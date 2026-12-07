"""API boundary for permanent waste report submission."""

from __future__ import annotations

import logging
import re
import sqlite3
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from app.api.waste_analysis import UPLOAD_DIR
from app.core.config import get_settings
from app.core.auth import (
    AuthenticatedUser,
    get_optional_authenticated_user,
    require_admin_user,
    require_authenticated_user,
)
from app.repositories import reports as report_repository
from app.repositories.reports import (
    DraftAccessDeniedError,
    ReviewValidationError,
    DraftAlreadySubmittedError,
    DraftAssetError,
    DraftNotFoundError,
    ReportNotFoundError,
    ValidationAlreadyDecidedError,
    create_report,
    get_report,
    list_reports,
    validate_report,
)
from app.services.ai.image_validation import ImageValidationError, validate_image
from app.services.ai.category_mapping import get_category_metadata
from app.services.ai.waste_rules import classify_item
from app.services.ai.confirmed_report_draft import draft_bilingual_report, draft_confirmed_report
from app.services.image_uploads import (
    MAX_UPLOAD_SIZE,
    UploadMetadataError,
    create_unique_upload_path,
    save_image_upload,
    upload_size_limit_message,
    validate_image_upload_metadata,
)
from app.services.report_email import _valid_address, dispatch_pending_report_emails


logger = logging.getLogger(__name__)
router = APIRouter()
REPORT_ID_PATTERN = re.compile(r"^[0-9a-f]{32}$")
REPORT_IMAGE_PATTERN = re.compile(r"^(?:original|annotated|after)\.(?:jpg|jpeg|png|webp)$")
REPORT_MEDIA_HEADERS = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
}
REPORT_MEDIA_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


WasteCategory = Literal["Recyclable Waste", "Non-Recyclable Waste", "Bulky Waste", "Hazardous Waste"]
ReportCategory = WasteCategory | Literal["Needs Confirmation"]


class ConfirmedWasteItem(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    category: WasteCategory | None = None
    material: str = Field(default="Unknown", max_length=150)
    condition_answers: dict[str, bool] = Field(default_factory=dict)
    review_id: str | None = Field(default=None, min_length=1, max_length=100)
    quantity: int | None = Field(default=None, ge=1, le=1000)


class ReviewedDetection(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    source_detection_id: str | None = Field(default=None, min_length=1, max_length=100)
    disposition: Literal["waste", "background", "removed", "attached_component", "needs_confirmation"]
    corrected_label: str = Field(default="", max_length=150)
    material: str = Field(default="Unknown", max_length=150)
    category: WasteCategory | None = None
    condition_answers: dict[str, bool] = Field(default_factory=dict)
    component_relation: Literal["attached", "detached", "unclear"] | None = None
    quantity: int | None = Field(default=None, ge=1, le=1000)


class ReportDraftRequest(BaseModel):
    locale: Literal["ms", "en", "both"] = "en"
    analysis_id: str | None = Field(default=None, min_length=1, max_length=64)
    confirmed_items: list[ConfirmedWasteItem] = Field(max_length=100)
    reviewed_detections: list[ReviewedDetection] = Field(max_length=200)
    split_recycling_review_ids: list[str] = Field(default_factory=list, max_length=100)
    user_description: str = Field(default="", max_length=1000)
    confirmed_address: str = Field(default="", max_length=500)
    confirmed_latitude: float | None = Field(default=None, ge=-90, le=90, allow_inf_nan=False)
    confirmed_longitude: float | None = Field(default=None, ge=-180, le=180, allow_inf_nan=False)

    @model_validator(mode="after")
    def coordinate_pair(self) -> "ReportDraftRequest":
        if (self.confirmed_latitude is None) != (self.confirmed_longitude is None):
            raise ValueError("Both confirmed coordinates are required together.")
        return self


@router.post("/draft")
async def generate_report_draft(
    request: ReportDraftRequest,
    user: Annotated[AuthenticatedUser, Depends(require_authenticated_user)],
) -> dict[str, str]:
    if user["role"] != "user":
        raise HTTPException(status_code=403, detail="Participant access is required.")
    facts = request.model_dump()
    try:
        reviewed = await run_in_threadpool(
            report_repository.validate_review_for_drafting,
            request.analysis_id, user["id"], facts,
        )
        items = reviewed["final_confirmed_items"] if reviewed else facts["confirmed_items"]
        if request.locale == "both":
            coordinates = ((request.confirmed_latitude, request.confirmed_longitude)
                           if request.confirmed_latitude is not None and request.confirmed_longitude is not None else None)
            return await run_in_threadpool(
                draft_bilingual_report, items, user_description=request.user_description,
                confirmed_address=request.confirmed_address, confirmed_coordinates=coordinates,
            )
        return await run_in_threadpool(
            draft_confirmed_report, items, user_description=request.user_description,
            confirmed_address=request.confirmed_address, locale=request.locale,
        )
    except DraftNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except DraftAccessDeniedError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except DraftAlreadySubmittedError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except (ReviewValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def category_for_items(items: list[ConfirmedWasteItem]) -> ReportCategory:
    if not items:
        return "Needs Confirmation"
    if any(item.category == "Hazardous Waste" for item in items):
        return "Hazardous Waste"
    if any(item.category == "Bulky Waste" for item in items):
        return "Bulky Waste"
    if any(item.category == "Non-Recyclable Waste" for item in items):
        return "Non-Recyclable Waste"
    if any(item.category == "Recyclable Waste" for item in items):
        return "Recyclable Waste"
    return "Needs Confirmation"


class ReportSubmission(BaseModel):
    analysis_id: str | None = Field(default=None, min_length=1, max_length=64)
    rule_version: Literal["1.0.0", "1.1.0", "1.2.0", "2.0.0"] | None = None
    reporter_role: Literal["guest", "user"]
    user_id: str | None = Field(default=None, max_length=100)
    guest_name: str | None = Field(default=None, max_length=120)
    guest_email: str | None = Field(default=None, max_length=254)
    title: str = Field(min_length=1, max_length=180)
    summary: str = Field(min_length=1, max_length=12000)
    waste_identified: str = Field(default="", max_length=2000)
    recommended_action: str = Field(default="", max_length=2000)
    environmental_concern: str = Field(default="", max_length=2000)
    draft_source: Literal["ollama", "template", "user"] = "user"
    draft_model_id: str | None = Field(default=None, max_length=200)
    user_edited_fields: list[Literal["title", "summary", "waste_identified", "recommended_action", "environmental_concern"]] = Field(default_factory=list, max_length=5)
    category: ReportCategory
    confirmed_items: list[ConfirmedWasteItem] = Field(max_length=100)
    reviewed_detections: list[ReviewedDetection] | None = Field(default=None, max_length=200)
    split_recycling_review_ids: list[str] = Field(default_factory=list, max_length=100)
    location: str = Field(min_length=1, max_length=500)
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    location_address: str | None = Field(default=None, max_length=500)
    location_address_source: Literal["google", "manual", "coordinates"] | None = None
    location_street: str | None = Field(default=None, max_length=200)
    location_city: str | None = Field(default=None, max_length=120)
    location_state: str | None = Field(default=None, max_length=120)
    location_postcode: str | None = Field(default=None, max_length=30)
    location_country: str | None = Field(default=None, max_length=120)
    location_source: Literal["gps", "map", "search"]
    site_notes: str = Field(default="", max_length=4000)

    @model_validator(mode="after")
    def validate_reporter(self) -> "ReportSubmission":
        if self.location_address_source == "coordinates" and not self.site_notes.strip():
            raise ValueError("Describe the incident location when no readable address is available.")
        if self.reporter_role == "guest":
            if not (self.guest_name or "").strip():
                raise ValueError("A name is required for guest reports.")
            email = (self.guest_email or "").strip()
            if "@" not in email or email.startswith("@") or email.endswith("@"):
                raise ValueError("A valid email is required for guest reports.")
        for item in self.confirmed_items:
            if self.rule_version is not None:
                verdict = classify_item(
                    item.name,
                    confirmed_material=item.material if item.material != "Unknown" else None,
                    answers=item.condition_answers,
                )
                if item.category == "Bulky Waste" and verdict["category"] != "Bulky Waste" and self.analysis_id is None:
                    raise ValueError(f"Confirm that {item.name} is discarded waste before reporting it.")
                if item.category is not None and verdict["category"] is not None and item.category != verdict["category"]:
                    raise ValueError(
                        f"{item.name} follows rule {verdict['rule_id']} for {verdict['category']}."
                    )
                continue
            rule = get_category_metadata(item.name)
            if rule["waste_category"] != "Unknown":
                expected = (
                    "Non-Recyclable Waste" if rule["waste_category"] == "Non-Recyclable"
                    else rule["waste_category"]
                )
                if item.category != expected:
                    raise ValueError(
                        f"{item.name} has a material disposal rule for {expected}. Correct the item name if the AI identified it incorrectly."
                    )
                item.material = rule["material"]
        if self.category != category_for_items(self.confirmed_items):
            raise ValueError("Report category must match the confirmed waste items.")
        return self


class ReportValidation(BaseModel):
    validation_status: Literal["valid", "invalid"]
    rejection_reason: str | None = Field(default=None, max_length=2000)


class ReportAssignment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    assignee_id: str
    reason: str = Field(default="", max_length=2000)


@router.post("", status_code=status.HTTP_201_CREATED)
async def submit_report(
    submission: ReportSubmission,
    user: Annotated[AuthenticatedUser, Depends(require_authenticated_user)],
    background_tasks: BackgroundTasks,
) -> dict[str, str]:
    if submission.analysis_id is None:
        raise HTTPException(status_code=422, detail="Analyze a photo before submitting, or upload a photo with the manual report form.")
    submission_data = _authorize_submission(submission, user)
    return await _create_report(submission_data, background_tasks)


def _authorize_submission(
    submission: ReportSubmission,
    user: AuthenticatedUser,
) -> dict[str, object]:
    if submission.reporter_role == "guest":
        raise HTTPException(status_code=403, detail="Community sign-in is required for reports.")

    if user["role"] != "user":
        raise HTTPException(status_code=403, detail="Participant access is required.")

    if (submission.analysis_id is not None
            and report_repository.analysis_draft_provider(submission.analysis_id) == "florence2"
            and submission.rule_version not in {"1.0.0", "1.1.0", "1.2.0", "2.0.0"}):
        raise HTTPException(status_code=422, detail="This Florence analysis requires the current waste rule version.")

    submission_data = submission.model_dump()
    for item in submission_data["confirmed_items"]:
        if not item["condition_answers"]:
            item.pop("condition_answers")
        if item["review_id"] is None:
            item.pop("review_id")
        if item["quantity"] is None:
            item.pop("quantity")
    submission_data["user_id"] = user["id"]
    submission_data["guest_name"] = None
    submission_data["guest_email"] = None
    submission_data["activity_affiliation"] = "unknown"
    settings = get_settings()
    submission_data["notification_email"] = user.get("email") if user.get("email_verified") is True else None
    submission_data["admin_notification_email"] = settings.admin_notification_email if _valid_address(settings.admin_notification_email) else None
    return submission_data


async def _create_report(submission: dict[str, object], background_tasks: BackgroundTasks) -> dict[str, str]:
    try:
        result = await run_in_threadpool(
            create_report,
            submission,
        )
        background_tasks.add_task(dispatch_pending_report_emails)
        return result
    except DraftNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except DraftAlreadySubmittedError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except DraftAccessDeniedError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ReviewValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except DraftAssetError as exc:
        raise HTTPException(status_code=410, detail=str(exc)) from exc
    except (OSError, TypeError, ValueError, sqlite3.Error) as exc:
        raise HTTPException(
            status_code=500,
            detail="The report could not be stored. Please try again.",
        ) from exc


@router.post("/with-image", status_code=status.HTTP_201_CREATED)
async def submit_report_with_image(
    user: Annotated[AuthenticatedUser, Depends(require_authenticated_user)],
    background_tasks: BackgroundTasks,
    payload: str = Form(...),
    image: UploadFile = File(...),
) -> dict[str, str]:
    try:
        submission = ReportSubmission.model_validate_json(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail=exc.errors(include_context=False),
        ) from exc
    if submission.analysis_id is not None:
        raise HTTPException(
            status_code=400,
            detail="An analyzed report must use its existing analysis draft.",
        )

    try:
        extension = validate_image_upload_metadata(image.filename, image.content_type)
    except UploadMetadataError:
        await image.close()
        raise HTTPException(
            status_code=415,
            detail=(
                "The image filename, extension, or MIME type is not supported. "
                "Use a JPG, PNG, or WEBP image."
            ),
        )

    submission_data = _authorize_submission(submission, user)
    try:
        destination = create_unique_upload_path(
            UPLOAD_DIR,
            prefix="report",
            extension=extension,
        )
    except (OSError, ValueError) as exc:
        await image.close()
        raise HTTPException(
            status_code=500,
            detail="The image could not be stored.",
        ) from exc
    try:
        await save_image_upload(image, destination)
        await run_in_threadpool(validate_image, destination)
        submission_data["uploaded_image_path"] = str(destination)
        return await _create_report(submission_data, background_tasks)
    except ImageValidationError as exc:
        raise HTTPException(status_code=400, detail=exc.public_message) from exc
    except ValueError as exc:
        if str(exc) == "IMAGE_TOO_LARGE":
            raise HTTPException(
                status_code=413,
                detail=upload_size_limit_message(MAX_UPLOAD_SIZE),
            ) from exc
        raise HTTPException(
            status_code=400,
            detail="The uploaded image is empty or invalid.",
        ) from exc
    finally:
        try:
            Path(destination).unlink(missing_ok=True)
        except OSError as exc:
            logger.warning(
                "report_upload_cleanup_failed error_type=%s",
                type(exc).__name__,
            )


@router.get("")
async def read_reports(
    _admin: Annotated[AuthenticatedUser, Depends(require_admin_user)],
) -> list[dict[str, object]]:
    return await run_in_threadpool(list_reports)


@router.post("/{report_id}/validation")
async def validate_submitted_report(
    report_id: str,
    validation: ReportValidation,
    admin: Annotated[AuthenticatedUser, Depends(require_admin_user)],
) -> dict[str, object]:
    try:
        return await run_in_threadpool(
            validate_report,
            report_id,
            validation.validation_status,
            admin["id"],
            validation.rejection_reason,
        )
    except ReportNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValidationAlreadyDecidedError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(
            status_code=500,
            detail="The validation decision could not be stored. Please try again.",
        ) from exc


@router.post("/{report_id}/assignment")
async def assign_report(
    report_id: str,
    assignment: ReportAssignment,
    admin: Annotated[AuthenticatedUser, Depends(require_admin_user)],
    background_tasks: BackgroundTasks,
) -> dict[str, object]:
    from app.services.collection_workflow import assign, TaskConflict, TaskForbidden
    try:
        return await run_in_threadpool(assign, report_id, assignment.assignee_id,
                                       admin["id"], assignment.reason)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except TaskConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except TaskForbidden as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/{report_id}/resolution")
async def resolve_report(
    report_id: str,
    _admin: Annotated[AuthenticatedUser, Depends(require_admin_user)],
) -> dict[str, object]:
    raise HTTPException(status_code=410, detail="Use staff cleanup submission and administrator verification.")


@router.get("/files/{report_id}/{filename}", response_class=FileResponse)
async def read_report_image(
    report_id: str,
    filename: str,
    _admin: Annotated[AuthenticatedUser, Depends(require_admin_user)],
) -> Response:
    if not REPORT_ID_PATTERN.fullmatch(report_id):
        raise HTTPException(status_code=404, detail="Image not found.")
    if not REPORT_IMAGE_PATTERN.fullmatch(filename):
        raise HTTPException(status_code=404, detail="Image not found.")

    if get_settings().persistence_backend == "postgres":
        from app.services.supabase_storage import get_file

        def read_private_image() -> bytes | None:
            with report_repository._connect() as database:
                image = database.execute(
                    """SELECT object_key FROM report_images
                       WHERE report_id = ? AND object_key = ?""",
                    (report_id, f"reports/{report_id}/{filename}"),
                ).fetchone()
                return get_file(image["object_key"]) if image else None

        try:
            image_bytes = await run_in_threadpool(read_private_image)
        except Exception as exc:
            import httpx

            if isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code == 404:
                raise HTTPException(status_code=404, detail="Image not found.") from exc
            raise HTTPException(status_code=503, detail="Image storage is unavailable.") from exc
        if image_bytes is None:
            raise HTTPException(status_code=404, detail="Image not found.")
        return Response(image_bytes, media_type=REPORT_MEDIA_TYPES[Path(filename).suffix.lower()],
                        headers=REPORT_MEDIA_HEADERS)

    report_root = report_repository.REPORT_ASSETS_DIR.resolve()
    image_path = (report_root / report_id / filename).resolve()
    try:
        image_path.relative_to(report_root)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Image not found.") from exc
    if not image_path.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(
        image_path,
        media_type=REPORT_MEDIA_TYPES[image_path.suffix.lower()],
        headers=REPORT_MEDIA_HEADERS,
    )


@router.get("/{report_id}")
async def read_report(
    report_id: str,
    _admin: Annotated[AuthenticatedUser, Depends(require_admin_user)],
) -> dict[str, object]:
    report = await run_in_threadpool(get_report, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    return report


__all__ = ["router"]

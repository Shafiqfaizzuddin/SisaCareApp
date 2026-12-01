"""Render a permanent, labeled preview from Florence analysis detections."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont


BOX_COLORS = {
    "likely_waste": "#167a56",
    "needs_confirmation": "#b7791f",
    "background": "#64748b",
}


def save_florence_preview(
    oriented_photo: Path,
    destination: Path,
    detections: list[dict[str, Any]],
) -> None:
    """Burn boxes and labels into a copy; leave the uploaded photo unchanged."""
    with Image.open(oriented_photo) as source:
        image = source.convert("RGB")

    draw = ImageDraw.Draw(image)
    line_width = max(2, round(min(image.size) / 250))
    font_size = max(12, round(min(image.size) / 35))
    font = ImageFont.load_default(size=font_size)
    padding = max(3, line_width)

    for detection in detections:
        box = detection["bounding_box"]
        x1, y1, x2, y2 = (box[key] for key in ("x1", "y1", "x2", "y2"))
        color = BOX_COLORS.get(detection.get("review_status"), BOX_COLORS["needs_confirmation"])
        draw.rectangle((x1, y1, x2, y2), outline=color, width=line_width)

        label = str(detection.get("display_name") or detection.get("label") or "Detected object")
        while label and draw.textbbox((0, 0), label, font=font)[2] + 2 * padding > image.width:
            label = label[:-1]
        if not label:
            continue
        left, top, right, bottom = draw.textbbox((0, 0), label, font=font)
        label_width = right - left + 2 * padding
        label_height = bottom - top + 2 * padding
        label_x = max(0, min(round(x1), image.width - label_width))
        label_y = max(0, round(y1) - label_height)
        draw.rectangle(
            (label_x, label_y, label_x + label_width, label_y + label_height),
            fill=color,
        )
        draw.text((label_x + padding, label_y + padding - top), label, fill="white", font=font)

    image.save(destination, format="JPEG", quality=92)

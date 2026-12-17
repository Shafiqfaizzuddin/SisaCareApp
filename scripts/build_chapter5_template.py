"""Build the editable Chapter 5 HTML source for the SisaCare.AI FYP report."""

from __future__ import annotations

from html import escape
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "reports" / "SisaCare_AI_Chapter_5_Template.html"


def e(value: object) -> str:
    return escape(str(value))


parts: list[str] = []


def add(html: str) -> None:
    parts.append(html)


def para(text: str) -> None:
    add(f"<p>{text}</p>")


def heading(number: str, title: str, level: int = 2) -> None:
    add(f"<h{level}>{e(number)} {e(title)}</h{level}>")


def table(number: str, title: str, headers: list[str], rows: list[list[str]]) -> None:
    add(f'<p class="caption">Table {e(number)} {e(title)}</p>')
    add("<table><thead><tr>" + "".join(f"<th>{e(x)}</th>" for x in headers) + "</tr></thead><tbody>")
    for row in rows:
        add("<tr>" + "".join(f"<td>{e(x)}</td>" for x in row) + "</tr>")
    add("</tbody></table>")


def figure(number: str, title: str, instruction: str) -> None:
    add(f'<div class="figurebox">[{e(instruction)}]</div>')
    add(f'<p class="figurecaption">Figure {e(number)} {e(title)}</p>')


def case_table(number: str, title: str, rows: list[tuple[str, str, str, str]]) -> None:
    table(number, title,
          ["Test ID and step", "Test data or action", "Expected result", "Actual result", "Result", "Evidence"],
          [[id_, action, expected, "[Record observation]", "[P/F/B/NT]", "[File or log ID]"]
           for id_, action, expected in rows])


add("<h1>CHAPTER 5<br>TESTING AND RESULTS</h1>")
para("This chapter presents the testing plan and result tables for SisaCare.AI, an AI-assisted community waste reporting web application. Functionality testing checks whether the main tasks work as expected for residents, municipal administrators and assigned staff. Usability testing collects feedback about how easy the application is to use. The tables in this template are ready for results from actual tests; no outcome, participant count or score is assumed in advance.")
para("The functionality test follows the current website flow: a resident selects an incident location, uploads a photo, reviews the AI-assisted draft and submits a report. The resident can then track the report, while an administrator reviews it and assigns work to a staff member. A separate check confirms that the photo-analysis service itself does not need map data. The usability questionnaire is available in Bahasa Melayu and English and uses the same question IDs in both languages.")

heading("5.1", "Testing Approach")
heading("5.1.1", "Test Environment and Participants", 3)
para("Testing should be performed using approved demonstration accounts and test reports. Record the actual build, date, device, browser and local service state before running the cases. Avoid using real resident information or creating false public waste reports. Administrator and staff actions should use test records only. Table 5.1 lists the information to record for a reproducible test.")
table("5.1", "Test Environment", ["Component", "Configuration used during testing"], [
    ["Application address and build", "[Live URL or local URL; commit/build; test date]"],
    ["Frontend and API", "[React/Vite build and FastAPI version or commit]"],
    ["Database and image storage", "[Supabase project or isolated test project; do not include credentials]"],
    ["Authentication", "[Test accounts: resident, administrator, staff; do not include passwords]"],
    ["Local AI", "[Florence-2 checkpoint; Ollama vision and report model identifiers; ready/unavailable state]"],
    ["Desktop browser and screen", "[Browser/version, operating system, screen size]"],
    ["Mobile or tablet browser", "[Device/browser or emulator and viewport size]"],
    ["Connectivity", "[Network type and whether the laptop-hosted Docker services were online]"],
])
para("Functional cases may be run by the researcher and repeated with a second tester where practical. Usability respondents should be people who have tried the role-specific workflow. Record the number recruited, completed and excluded. A participant who did not test a feature should not be asked to rate that feature as though they used it.")

heading("5.1.2", "Test Recording and Result Criteria", 3)
para("For each functionality step, compare the observed result with the expected result. Save a screenshot or a non-sensitive log reference as evidence. Mark the step Pass only when the expected behaviour was observed. A failed step should include the actual message or behaviour and the date of retesting. Do not write a password, Google token, SMTP key or tunnel token in the evidence.")
table("5.2", "Functionality Result Criteria", ["Code", "Meaning"], [
    ["P — Pass", "The observed result matches the expected result."],
    ["F — Fail", "The observed result differs from the expected result; record the defect."],
    ["B — Blocked", "The test could not finish because a required service, account or dependency was unavailable; record the reason."],
    ["NT — Not tested", "The step has not yet been run. Do not count it as a pass or fail."],
])
para("The pass rate may be calculated as: passed steps ÷ (passed steps + failed steps) × 100. Report blocked and not-tested steps separately. This measure checks function behaviour; it does not measure Florence-2 recognition accuracy or prove that every report description is factually correct.")

heading("5.2", "Functionality Testing")
para("The functionality test is based on the sample's test-step format, with test data, expected result, actual result and Pass/Fail columns. SisaCare.AI cases cover account access, incident location, photo analysis, report creation, administrator review, staff work, bilingual content and supporting services. Table 5.3 summarises the test areas. Fill the result column only after running the cases.")
table("5.3", "Functionality Test Case Summary", ["Case", "Area", "Main check", "Result"], [
    ["FT01", "Accounts and permissions", "Registration, Google login, logout and role restrictions", "[P/F/B/NT]"],
    ["FT02", "Incident location and photo", "Pin, upload validation and location requirement", "[P/F/B/NT]"],
    ["FT03", "Waste image analysis", "Florence-2, rules, uncertainty and service failure", "[P/F/B/NT]"],
    ["FT04", "Report draft", "Bilingual draft, fallback and user edits", "[P/F/B/NT]"],
    ["FT05", "Submission and resident tracking", "Reference, ownership and report status", "[P/F/B/NT]"],
    ["FT06", "Administrator workflow", "Review, reject, verify, assign and resolve", "[P/F/B/NT]"],
    ["FT07", "Staff workflow", "Assigned task, progress and evidence", "[P/F/B/NT]"],
    ["FT08", "Learn content and language", "Published articles and BM/EN display", "[P/F/B/NT]"],
    ["FT09", "Notifications and persistence", "Email delivery state and Supabase records", "[P/F/B/NT]"],
])

heading("5.2.1", "Accounts and Permissions", 3)
para("Use separate resident, administrator and staff accounts. Test a new account only in a safe test environment or with an address approved for the study. Google login must use a verified Google account; the Google email domain does not give administrator access.")
case_table("5.4", "Account and Permission Test Results", [
    ("FT01-01", "Register with a new valid email and password.", "The account is created and the confirmation-email step is shown where enabled."),
    ("FT01-02", "Try a wrong password or unverified/invalid Google credential.", "Sign-in is refused with a useful error; no private page is opened."),
    ("FT01-03", "Sign in with a verified Google account from a non-UiTM domain.", "The resident account opens without an email-domain restriction."),
    ("FT01-04", "Sign out, refresh, then try a protected URL.", "The session is invalidated and the protected page requires login."),
    ("FT01-05", "As a resident or staff member, call an administrator action or open an administrator page.", "The server denies the action; a hidden browser button alone is not the security control."),
])

heading("5.2.2", "Incident Location and Photo Upload", 3)
para("The current reporting page asks for a location before enabling the photo control. This is an interface sequence. The analysis endpoint can still be tested separately without coordinates to verify that image analysis does not depend on Google Maps.")
case_table("5.5", "Incident Location and Photo Test Results", [
    ("FT02-01", "Search for a place or select a manual pin; confirm the location.", "One location picker confirms a pin and shows an address or location summary."),
    ("FT02-02", "Try to continue without confirming a pin.", "Photo control or final submission remains unavailable, with a clear prompt to confirm location."),
    ("FT02-03", "Upload a valid JPG, PNG or WEBP test photo within the stated size limit.", "The photo preview appears and the analysis request starts once."),
    ("FT02-04", "Upload an unsupported or oversized file.", "The file is rejected with a clear message; existing entered information remains available."),
    ("FT02-05", "Call the authenticated photo-analysis endpoint without latitude or longitude using a valid test image.", "Analysis runs without map coordinates; a map service is not needed for inference."),
    ("FT02-06", "Select a test location outside UiTM Arau and submit a valid report.", "The application does not reject it because of a former campus boundary."),
])

heading("5.2.3", "Waste Image Analysis and Classification", 3)
para("Use a small labelled test set with clear recyclable, non-recyclable, bulky, hazardous, mixed and no-waste photos. Record the image ID and expected visible objects before testing. These cases check the pipeline and error handling. Recognition accuracy requires a separate annotated-image evaluation and must not be inferred from a few examples.")
case_table("5.6", "Waste Analysis Test Results", [
    ("FT03-01", "Analyse a clear test photo while Florence-2 is ready.", "The response contains model information, candidate labels and valid image-relative boxes; the original photo remains visible."),
    ("FT03-02", "Use a photo with a known label such as tin can, plastic bottle or battery.", "The existing rule mapping assigns the appropriate application category per item."),
    ("FT03-03", "Use a generic bottle/can or an unmapped waste object.", "The local visual fallback is attempted; unsupported certainty is not presented as verified fact."),
    ("FT03-04", "Use a mixed-waste photo.", "Different waste types keep separate categories; repeated detections are grouped without claiming a confirmed object count."),
    ("FT03-05", "Use a no-waste or background-heavy photo.", "Background objects are not automatically treated as discarded waste; raw detections remain available for review."),
    ("FT03-06", "Stop or isolate the local Florence-2/vision service, then retry the test.", "The application reports an analysis failure or retry state; it does not present a fabricated successful classification."),
])

heading("5.2.4", "Automatic Report Draft", 3)
para("The report model receives structured waste facts from the application. Check the editable title and description, including the Bahasa Melayu section above the English section. Compare the draft with the supplied photo and confirmed location. The model must not invent quantities, causes, urgency or completed work.")
case_table("5.7", "Report Draft Test Results", [
    ("FT04-01", "Complete analysis for a clear waste photo.", "An initial editable report draft appears without a separate Generate action."),
    ("FT04-02", "Inspect the new draft in BM and EN.", "The standard Bahasa Melayu section appears first, followed by English; waste types are not repeated for every detection."),
    ("FT04-03", "Edit a title or description, then change an unrelated field.", "The manual edit remains and is not overwritten by a background update."),
    ("FT04-04", "Make an optional analysis correction.", "Mapping updates where relevant; the user is offered regeneration without silently replacing edited text."),
    ("FT04-05", "Make the local Ollama report model unavailable.", "A factual editable template appears and submission can continue when other required fields are valid."),
])

heading("5.2.5", "Report Submission and Resident Tracking", 3)
case_table("5.8", "Submission and Tracking Test Results", [
    ("FT05-01", "Submit a valid test report with a confirmed location and photo.", "The report is stored once and receives a unique short SCAI reference."),
    ("FT05-02", "View the recent reports list as the reporter.", "The submitted report appears with its current status and correct owner."),
    ("FT05-03", "Try to open another resident's report by changing the report ID.", "The backend refuses access to the other resident's private report."),
    ("FT05-04", "Refresh after submission and inspect the stored photo and report.", "The report and private image remain available through authorised access."),
])

heading("5.2.6", "Administrator Review and Assignment", 3)
para("An administrator should use test reports to verify that a report is not marked resolved merely because it was submitted. A rejection needs a reason. Staff assignment is to an individual, not a team. Status history should show the actions taken.")
case_table("5.9", "Administrator Workflow Test Results", [
    ("FT06-01", "Open a submitted test report in the review queue.", "Photo, location, waste summary and submitted description are visible for review."),
    ("FT06-02", "Verify a valid test report.", "Status changes to Verified and a dated activity entry is recorded."),
    ("FT06-03", "Reject a separate invalid or duplicate test report with a reason.", "Status changes to Rejected and the reason is saved and visible where permitted."),
    ("FT06-04", "Assign a verified report to one staff member.", "The individual assignee and Assigned status are saved; no team selection is required."),
    ("FT06-05", "Review staff-submitted cleanup proof and approve resolution.", "Only an administrator action changes the report to Resolved; resolution details and history are retained."),
])

heading("5.2.7", "Staff Task and Evidence", 3)
case_table("5.10", "Staff Workflow Test Results", [
    ("FT07-01", "Sign in as the assigned staff member.", "Only the staff member's assigned task is shown."),
    ("FT07-02", "Start the assigned task.", "Status becomes In Progress and the action is recorded."),
    ("FT07-03", "Add a cleanup note and valid after-photo; submit proof.", "Evidence is stored and the task waits for administrator verification."),
    ("FT07-04", "Try to open another staff member's task.", "The backend denies unauthorised access."),
])

heading("5.2.8", "Learn Content and Language", 3)
case_table("5.11", "Learn and Language Test Results", [
    ("FT08-01", "Open the public Learn page on phone and desktop.", "Published articles and images display without horizontal overflow; hidden articles are absent."),
    ("FT08-02", "As administrator, create or edit a test article with an image, then publish or hide it.", "The public page reflects publication state; the article is not deleted when hidden."),
    ("FT08-03", "Switch the interface between Bahasa Melayu and English.", "Labels change language while report IDs, categories and saved records remain stable."),
])

heading("5.2.9", "Notifications and Data Persistence", 3)
para("Run the notification tests only when the test SMTP and administrator mailbox are configured. A queued or failed email must not undo a successfully saved report. Do not interpret an unavailable SMTP service as a failed reporting workflow.")
case_table("5.12", "Notification and Persistence Test Results", [
    ("FT09-01", "Submit a test report with notification channels configured.", "An administrator alert is queued or delivered once; record the observed delivery state."),
    ("FT09-02", "Advance a test report to In Progress and Resolved.", "The resident's status notifications are queued or delivered according to configuration; no duplicate event is created."),
    ("FT09-03", "Temporarily make test SMTP unavailable.", "The report/status remains saved; email delivery shows a retryable failure."),
    ("FT09-04", "Check the test report and uploaded image after a service restart.", "The Supabase record and private image persist and remain linked to the original owner."),
])

heading("5.2.10", "Overall Functionality Results", 3)
table("5.13", "Functionality Testing Summary", ["Area", "Pass", "Fail", "Blocked", "Not tested", "Main evidence"],
      [[name, "[ ]", "[ ]", "[ ]", "[ ]", "[IDs]"] for name in [
          "Accounts and permissions", "Location and photo", "Waste analysis", "Report draft",
          "Submission and tracking", "Administrator workflow", "Staff workflow",
          "Learn and language", "Notifications and persistence", "Total"]])
para("After testing, write a short factual paragraph here: [number] of [number] executed steps passed, [number] failed and [number] were blocked. The main failures were [issue IDs]. They were [fixed/retested or left for future work]. Do not describe blocked or untested cases as successful.")

heading("5.3", "Usability Testing")
para("Usability testing asks participants to perform a role-appropriate task and then answer the bilingual Google Forms questionnaire. The questionnaire follows the sample's use of respondent background, a five-point agreement scale and feedback about system features, clarity, consistency, error handling and satisfaction. SisaCare.AI also asks about navigation, response speed, AI-assisted reporting and role-specific work. The full questionnaire is provided separately in the SisaCare.AI BM/EN Google Form template.")

heading("5.3.1", "Participants and Procedure", 3)
para("Recruit [number] residents, [number] administrators and [number] staff members for the prototype test. Explain the purpose of the study, ask for consent and provide a test account or test record where needed. A resident should try the location, photo, draft and report-tracking flow. An administrator should inspect and process a test report. A staff member should inspect an assigned test task and submit evidence. Each participant chooses Bahasa Melayu or English before the questions appear. Email collection is used to check duplicate responses; individual email addresses must not be printed in the chapter.")
para("Record the testing date range [dates], recruitment method [method], number of completed responses [n] and any excluded responses [n and reason]. The device and role distribution should come from actual survey exports. If the test is performed on the live site, use authorised demonstration records and avoid sending false public reports.")
table("5.14", "Usability Rating Scale", ["Score", "Bahasa Melayu", "English"], [
    ["1", "Sangat tidak setuju", "Strongly disagree"], ["2", "Tidak setuju", "Disagree"],
    ["3", "Neutral", "Neutral"], ["4", "Setuju", "Agree"], ["5", "Sangat setuju", "Strongly agree"],
])
table("5.15", "Participant Background Summary", ["Characteristic", "Group", "Frequency (n)", "Percentage (%)"], [
    ["Role tested", "Resident / Administrator / Staff", "[ ]", "[ ]"],
    ["Survey language", "Bahasa Melayu / English", "[ ]", "[ ]"],
    ["Age range", "18–24 / 25–34 / 35–44 / 45+ / Prefer not to say", "[ ]", "[ ]"],
    ["Main device", "Smartphone / Tablet / Laptop / Desktop", "[ ]", "[ ]"],
    ["Previous online reporting experience", "Never / Once or twice / Several times / Often", "[ ]", "[ ]"],
])
figure("5.1", "Respondents by Tested Role", "Insert chart from actual questionnaire responses, with resident, administrator and staff counts")
figure("5.2", "Respondents by Main Device", "Insert chart from actual questionnaire responses")
para("Figure 5.1 shows [describe the actual role distribution]. Figure 5.2 shows [describe the actual device distribution]. Do not infer that the sample represents all community residents unless the recruitment method supports that claim.")

heading("5.3.2", "Scoring Method", 3)
para("For each statement, count the valid answers at scores 1 to 5. The mean score is calculated as (1×n₁ + 2×n₂ + 3×n₃ + 4×n₄ + 5×n₅) ÷ N, where N is the number of valid answers to that statement. The category mean is the average of the statement means in that category, provided their valid sample sizes are reported. The BM and EN form versions use matching item IDs, so answers can be combined after checking that the statements have the same meaning. Resident, administrator and staff feature results should be reported separately.")

COMMON = [
    ("5.16", "Consistency Results", [("U01", "The layout, colours and labels are consistent across pages."), ("U02", "The same buttons and icons behave consistently.")]),
    ("5.17", "Clarity Results", [("U03", "Text and instructions are easy to read and understand."), ("U04", "The next step in each task is clear.")]),
    ("5.18", "System Feedback Results", [("U05", "The system shows when an action is being processed."), ("U06", "The result of an action is clear.")]),
    ("5.19", "Navigation Results", [("U07", "Needed features are easy to find."), ("U08", "Returning to a previous page or dashboard is easy.")]),
    ("5.20", "Error Handling Results", [("U09", "Error messages are easy to notice."), ("U10", "Error messages explain what to do next.")]),
    ("5.21", "Satisfaction Results", [("U11", "The website is comfortable to use on the participant's device."), ("U12", "Overall experience is satisfactory.")]),
    ("5.22", "Efficiency Results", [("U13", "The task has no unnecessary steps."), ("U14", "Pages and actions respond in a reasonable time.")]),
]
heading("5.3.3", "General Usability Results", 3)
para("Tables 5.16 to 5.22 record the seven general usability areas. Enter the response counts and mean for each statement after collecting the form results. Describe both strengths and lower-scoring items without calling a score a proof of technical correctness.")
for number, title, items in COMMON:
    table(number, title, ["Item", "Statement", "1", "2", "3", "4", "5", "N", "Mean"],
          [[id_, statement, "[ ]", "[ ]", "[ ]", "[ ]", "[ ]", "[ ]", "[ ]"] for id_, statement in items] +
          [["", "Category mean", "", "", "", "", "", "", "[ ]"]])
    para(f"Table {number} shows [state the actual highest and lowest scoring item, their means, and any relevant participant comment].")

heading("5.3.4", "Resident Feature Results", 3)
para("Resident questions measure the reporting journey and the clarity of AI-assisted information. They measure usability perceptions, not model-detection accuracy. Only resident responses should be included in Table 5.23.")
table("5.23", "Resident Reporting Results", ["Item", "Statement", "1", "2", "3", "4", "5", "N", "Mean"],
      [[id_, statement, "[ ]", "[ ]", "[ ]", "[ ]", "[ ]", "[ ]", "[ ]"] for id_, statement in [
          ("R01", "Selecting and confirming an incident location is easy."),
          ("R02", "The participant understands that AI results may contain errors."),
          ("R03", "The waste summary is easy to understand."),
          ("R04", "The BM and EN draft is readable and editable."),
          ("R05", "Report information is easy to review before submission."),
          ("R06", "The participant can find and understand the report status."),
      ]] + [["", "Resident mean", "", "", "", "", "", "", "[ ]"]])
para("Table 5.23 shows [summarise actual resident scores]. Comments about wrong AI labels should be recorded separately from usability scores and checked against the test photos before claiming an AI accuracy issue.")

heading("5.3.5", "Administrator Feature Results", 3)
table("5.24", "Administrator Workflow Results", ["Item", "Statement", "1", "2", "3", "4", "5", "N", "Mean"],
      [[id_, statement, "[ ]", "[ ]", "[ ]", "[ ]", "[ ]", "[ ]", "[ ]"] for id_, statement in [
          ("A01", "Reports needing review are easy to find."),
          ("A02", "Photo, location, report details and waste items are clear."),
          ("A03", "AI results, reporter edits and admin decisions are distinguishable."),
          ("A04", "Verification or rejection and its reason are easy to record."),
          ("A05", "Assigning a report to staff and tracking progress is easy."),
          ("A06", "Resolution and activity history are easy to manage."),
      ]] + [["", "Administrator mean", "", "", "", "", "", "", "[ ]"]])
para("Table 5.24 shows [summarise actual administrator scores]. Include only responses from people who tested the administrator workflow.")

heading("5.3.6", "Staff Feature Results", 3)
table("5.25", "Staff Task Results", ["Item", "Statement", "1", "2", "3", "4", "5", "N", "Mean"],
      [[id_, statement, "[ ]", "[ ]", "[ ]", "[ ]", "[ ]", "[ ]", "[ ]"] for id_, statement in [
          ("S01", "Assigned tasks are easy to find."),
          ("S02", "Location, photo and task details are clear."),
          ("S03", "Updating task progress is easy."),
          ("S04", "Submitting cleanup evidence is easy."),
      ]] + [["", "Staff mean", "", "", "", "", "", "", "[ ]"]])
para("Table 5.25 shows [summarise actual staff scores]. If no staff participant was tested, state this as a limitation instead of entering a score.")

heading("5.3.7", "Overall Usability and Open Feedback", 3)
table("5.26", "Overall Usability Summary", ["Area", "Valid respondents (N)", "Mean", "Notes"],
      [[area, "[ ]", "[ ]", "[Observation]"] for area in [
          "Consistency", "Clarity", "System feedback", "Navigation", "Error handling",
          "Satisfaction", "Efficiency", "Resident features", "Administrator features", "Staff features"]])
para("The open-ended questions ask participants which part was hardest to use and what they would improve. Group similar comments into themes, but do not turn a single comment into a general finding. Use anonymous quotations only if the respondent did not include identifying information.")
table("5.27", "Open Feedback Themes", ["Theme", "Number of comments", "Anonymous example or issue", "Possible action"],
      [["[Theme 1]", "[ ]", "[Paraphrase or anonymous quote]", "[Action]"],
       ["[Theme 2]", "[ ]", "[Paraphrase or anonymous quote]", "[Action]"],
       ["[Theme 3]", "[ ]", "[Paraphrase or anonymous quote]", "[Action]"]])

heading("5.4", "Discussion and Improvements")
para("Compare the functionality results with the questionnaire scores. A feature can pass a technical test but still be confusing to participants. Likewise, a high satisfaction score does not prove that all report data or AI labels are correct. For each important issue, state the evidence, what changed, and whether it was retested. If no change was made before submission, list it as future work.")
table("5.28", "Issues and Follow-up Actions", ["Issue ID", "Evidence and affected task", "Change or recommendation", "Retest result"],
      [["[I01]", "[Test ID or survey item]", "[Action]", "[P/F/Not retested]"],
       ["[I02]", "[Test ID or survey item]", "[Action]", "[P/F/Not retested]"],
       ["[I03]", "[Test ID or survey item]", "[Action]", "[P/F/Not retested]"]])
para("Limitations of this evaluation include [sample size, convenience sampling, test devices, dependence on the local AI laptop, unavailable external services, and any feature that was not tested]. Explain how these limits affect the strength of the conclusions. If AI recognition accuracy was not measured with annotated photos and defined metrics, state that clearly.")

heading("5.5", "Summary")
para("This chapter described the functionality and usability testing of SisaCare.AI. The functionality test covered [number] executed steps across account access, location and photo upload, waste analysis, drafting, report tracking, administrator review, staff work and supporting services. Of these, [number] passed, [number] failed and [number] were blocked. The most important issue found was [issue], which was [resolved and retested / left for future work].")
para("The usability questionnaire received [number] valid responses: [number] residents, [number] administrators and [number] staff members. Participants answered in Bahasa Melayu or English using the same five-point scale. The strongest area was [area and mean], while [area and mean] needs the most improvement. The comments suggested [brief themes]. These findings show what the prototype does well and which parts should be improved, subject to the sample and testing limitations stated above. Chapter 6 discusses the project conclusion and future work.")

add('<h2>Appendix Pointers</h2>')
para("Appendix A: Include completed functionality testing forms or a readable export of Tables 5.4–5.12, with sensitive data removed. Appendix B: Include screenshots or a PDF export of the BM/EN Google Forms questionnaire and its section routing. Keep raw response sheets in private storage; the thesis should show only aggregated counts and anonymous comments.")

style = """
@page { size: A4; margin: 2.5cm; }
body { font-family: 'Times New Roman', serif; font-size: 12pt; line-height: 1.5; color: #111; }
h1 { text-align: center; font-size: 14pt; margin: 0 0 18pt; line-height: 1.5; }
h2 { font-size: 12pt; margin: 16pt 0 7pt; page-break-after: avoid; }
h3 { font-size: 12pt; margin: 13pt 0 6pt; page-break-after: avoid; }
p { text-align: justify; margin: 0 0 10pt; }
.caption { text-align: center; font-weight: bold; margin: 11pt 0 5pt; page-break-after: avoid; }
table { width: 100%; border-collapse: collapse; font-size: 9.5pt; line-height: 1.2; margin: 0 0 12pt; table-layout: fixed; }
th, td { border: 1px solid #222; padding: 5px; vertical-align: top; overflow-wrap: break-word; }
th { font-weight: bold; background: #e9eee9; }
tr { page-break-inside: avoid; }
.figurebox { min-height: 80pt; border: 1px dashed #888; text-align: center; padding: 18pt; margin-top: 10pt; color: #555; }
.figurecaption { text-align: center; margin: 4pt 0 14pt; }
"""
OUTPUT.write_text("<!doctype html><html lang='en'><head><meta charset='utf-8'><title>SisaCare.AI Chapter 5 Template</title><style>" + style + "</style></head><body>" + "\n".join(parts) + "</body></html>", encoding="utf-8")
print(OUTPUT)

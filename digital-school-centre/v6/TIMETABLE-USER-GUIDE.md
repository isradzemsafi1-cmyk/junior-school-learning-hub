# Digital School Centre V6 Timetable Workspace

## Purpose
The timetable workspace follows the school-planning workflow represented by the supplied aSc Timetables project: configurable lesson periods and breaks, teacher workloads, classes and streams, weekly subject requirements, automatic allocation, clash checking, timetable views, version validation and publication.

## Set up a school timetable
1. Open `app/timetable.html` from the V6 workspace.
2. Configure the school days, lesson periods, lesson duration, start time, short break and lunch break.
3. Add teachers, enter their qualified learning areas, and set weekly, daily and consecutive-period limits.
4. Add each grade/stream and its home classroom.
5. Add weekly subject requirements, assigning a qualified teacher and room where applicable.
6. Generate the timetable. Review unplaced periods and workload warnings.
7. Use the view selector for class, teacher, room or whole-school master views.
8. Move a scheduled lesson only after checking that the target slot is free.
9. Save a draft to the selected school workspace, validate it, and publish only after successful validation.

## Import from aSc Timetables
The supplied `.roz` file is a native aSc project file and is not a CSV spreadsheet. The web application does not attempt to decode this proprietary binary format. In aSc, export the teaching requirements or workload data as CSV and arrange the columns using `app/timetable-import-template.csv`. Required columns are `class`, `teacher`, `subject` and `periods`; optional columns are `stream`, `room`, `block`, `day` and `period`. Import the CSV in the Advanced timetable tools section.

## Workload and clash rules
- A teacher cannot be assigned to two classes in the same period.
- A class/stream cannot receive two lessons in the same period.
- A room cannot host two lessons in the same period.
- Weekly, daily and consecutive-period limits are enforced during generation and shown for each teacher.
- Each teacher must explicitly list every learning area they are qualified to teach. The database validator checks those qualifications before publication.
- Double and triple blocks are preferred when requested, but the generator may split blocks when necessary.
- Unplaced lessons remain visible and must be resolved before a draft can be saved.

## Database workflow
The browser uses the school's Supabase workspace and the signed-in user's membership. A draft must be saved, passed through `validate_timetable_version`, and then published through `publish_timetable_version`. Publication is restricted to school leadership. Never put a Supabase service-role or secret key in the browser configuration.

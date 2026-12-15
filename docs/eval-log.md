# Evaluation log

One change at a time, each measured against the previous version on the Campus Canteen set (60 claims). The Lab Booking set (30 claims) was written after tuning stopped and was run once.

| Version | Change | Accuracy | Real work hidden | Padding passed | Kept? |
|---|---|---|---|---|---|
| v0 | First matcher | 75.0% (45/60) | 3 | 0 | baseline |
| v1 | Teammate-owned evidence weighted 0.5 instead of 0.45, so "you claimed Aarav's PR" reads as partly, not nothing | 86.7% (52/60) | 3 | 0 | yes |
| v2 | Bonus when two or more of the member's own items match | 83.3% (50/60) | 3 | **2** | **no, reverted**: let a reporter's "I fixed it" and an unfinished item pass as supported |
| v3 | Planning claims count tickets the member created | 90.0% (54/60) | 1 | 0 | yes |
| v4 | Ignore "doc", "PR" and "ticket" when comparing words (a first try that also ignored "page" broke "cart page" and was narrowed) | 91.7% (55/60) | 1 | 0 | yes |
| held out | Lab Booking, no tuning | 90.0% (27/30) | 0 | 1 | |

Remaining errors are mostly judgment calls: for example, "Paired with Aarav on the menu API" is labelled not trackable, but Rohan did review that PR, so the app says partly.

Results files: `eval/results-v*.json`, `eval/results-campus-canteen.json`, `eval/results-lab-booking.json`.

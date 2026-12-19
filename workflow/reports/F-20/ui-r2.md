# UI check, F-20 Round 2

Verdict: PASS. UI-1 (High) and UI-2 (Low) are fixed. No new issues.
Counts: Critical 0, High 0, Medium 0, Low 0.
Server: `next start -p 3800`, stopped afterwards.

## UI-1 (error-link focus under sticky header): verified fixed
I clicked the first and last field link in the error summary and measured the label top against the sticky header bottom.
The headers were sticky from 700 up and static at 640, so no offset is needed at 640.
Page / width / language / label vs header:
- general form (/enquiry?intent=general), `name`, widths 700, 768 and 896, en and kn: label top 132 against header bottom 117. Clear by 15px.
- price form (/enquiry?intent=price&product=embroidery), `req-place`, widths 700, 768 and 896, en and kn: label top 132 against header bottom 117. Clear.
- price form, `req-reply-call`, same widths, en and kn: label top 200 or 205 against header bottom 117. Clear.
- at 640 the header is static, so the label sits at 16 and nothing covers it.
- Focus lands on the correct input every time.
Screenshots: screenshots/r2-err-{en,kn}-{gen,price}-768.png. These show the page after the last link was clicked. On the general form that link is "View contact guidance", so they are not useful for the label check. The measurements above are the evidence.

## Hash jumps: pass
- /machines/embroidery#demo at 768: target top 132 against header bottom 117. Visible (r2-hashdemo-768.png).
- /machines/embroidery#included at 768: target top 132 against header bottom 117. Visible (r2-hashincluded-768.png).

## UI-2 (/support card grid): verified fixed
- At 768 the help cards sit 2 + 2 + 1, and "Something else" spans the full width. No empty gap (r2-support-768.png).
- At 768 and 1024 there is no horizontal overflow (scrollWidth equals the viewport width). The 1024 screenshot is r2-support-1024.png.
- One small thing, not worth fixing: in the "Thread and supplies" card, the link sits at the bottom with empty space above it. This comes from the neighbouring card being taller and does not hurt usability.

## Nothing new broke
- Layout and header at 700 to 896 are unchanged.
- There is no overflow at 768 or 1024.

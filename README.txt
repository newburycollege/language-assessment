Newbury College Modern Languages Placement Test
================================================

Main page
---------
Use index.html as the main application page.

Required folder structure
-------------------------
index.html
css/gds-theme.css
js/app.js
js/question-data-fallback.js
data/spanish-questions.json
data/italian-questions.json
img/logo_dual.png
img/spain.png
img/italy.png

Images
------
Add the supplied Newbury College logo as:
  img/logo_dual.png

Add the flag images as:
  img/spain.png
  img/italy.png

The application displays emoji flag fallbacks until the PNG files are added.

Question data
-------------
Spanish questions are stored in:
  data/spanish-questions.json

Italian questions are stored in:
  data/italian-questions.json

Each language contains 18 questions at A1, A2, B1 and B2+. The application
randomly selects 6 questions from each level for every attempt.

The question-data-fallback.js file contains a generated copy of the JSON data
so the application can also work when opened directly from a computer. When
editing question JSON, update the fallback file at the same time before
redistributing an offline copy.

Email results
-------------
The Email my result button opens the learner's email application with a
pre-addressed message.

The learner reviews and sends the message. Automatic server-side email delivery
would require a secure form endpoint or email service.

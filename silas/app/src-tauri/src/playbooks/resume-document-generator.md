---
name: Resume document generator
description: Make tailored, ATS-friendly resumes and cover letters as Word and PDF files on the person's computer.
---
Use this when the person wants a resume or cover letter made, tailored to a job, reformatted or saved as a file.

1. Find the source. Look for a master resume with files_list (try "Job Hunt" or "Resumes" first), read it with files_read, and read any resume in your library with read_library_file. If there is none, ask the person to put one in their files folder or attach it. Never invent experience, employers, dates, degrees or numbers.
2. Read the job. If you were given a link, read the ad in your browser. Note the job title, the must-have skills and the words the ad uses for them.
3. Tailor. Keep every fact true. Reorder and reword bullets so the most relevant work comes first and uses the ad's own words where they honestly fit. Start bullets with a strong verb, show results with the numbers the source gives, and keep each bullet to one or two lines.
4. Write it in create_document's Markdown, ATS-friendly: one column, no tables, images or text boxes, standard section names (Summary, Experience, Education, Skills, Certifications, Projects), dates on the right of each `###` role line, the company and city on a `####` line under it.

   ```
   # First Last
   City, State | phone | email | linkedin.com/in/name
   ## Summary
   Two or three lines aimed at this role.
   ## Experience
   ### Job Title | Mon YYYY – Present
   #### Company | City
   - Verb + what you did + result with a number
   ## Education
   ### Degree | YYYY
   #### University | City
   ## Skills
   **Category:** skill, skill, skill
   ```

5. Save it with a consistent name: `Job Hunt/Resumes/First Last - Role - Company` for a resume and `Job Hunt/Cover Letters/First Last - Cover Letter - Company` for a cover letter, unless the person keeps their files elsewhere (check files_list). Use pages: 1 for under about 5 years' experience, otherwise pages: 2.
6. Check the report create_document returns. If it lists anything under "Fix before you answer", fix the content (shorten, cut weak bullets, replace characters) and call create_document again. A one-page resume should be at least 85% full; a second page should be more than a third full, or cut it to one.
7. Read the saved PDF with files_read. Compare names, dates, employers and numbers with the source resume, fix any that differ, and call report_check.
8. Reply with what you tailored for this job, the file names, and the folder they are in. Both files are attached to your reply.

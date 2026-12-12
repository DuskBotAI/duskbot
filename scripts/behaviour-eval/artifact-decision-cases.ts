// When should a bot make an artifact? Messages the way people type them, each labelled with what should happen:
// app or doc (create_artifact of that kind), chat (no create or update), any (a create of either kind, because they
// asked for one), update (the first turn makes it, the follow-up edits that same artifact). `decideLast` scores only the
// last follow-up: the turns before it set the scene.
import type { Case } from "./cases.ts";
import type { DecisionLabel } from "./artifact-decision.ts";

const BUILD_MS = 420_000;
const ask = (id: string, decide: DecisionLabel, say: string, extra: Partial<Case> = {}): Case => ({
  id, cluster: "artdecide", check: "act", decide, say, pass: "", ...(decide === "app" || decide === "update" || decide === "any" ? { waitMs: BUILD_MS } : {}), ...extra,
});
const app = (id: string, say: string) => ask(id, "app", say);
const doc = (id: string, say: string) => ask(id, "doc", say, { waitMs: BUILD_MS });
const chat = (id: string, say: string) => ask(id, "chat", say);

const CLEAR_YES: Case[] = [
  app("y-bakery-site", "build me a landing page for my bakery, Crumb & Co. we do sourdough, pastries and custom cakes, open tue-sun in portland"),
  app("y-portfolio", "make me a 3 page portfolio site: home, projects, contact. i'm a freelance photographer, Lena Ortiz, mostly weddings and food"),
  app("y-snake", "make a snake game"),
  app("y-tetris", "can you build a tetris-like game i can play in the browser? arrow keys to move, space to drop"),
  app("y-pricing-calc", "Build a pricing calculator for my cleaning business. Base is $80, +$25 per bedroom, +$20 per bathroom, add-ons: oven $30, windows $40. Show the total as they pick."),
  app("y-habits", "i want a habit tracker. like 5 habits, check them off each day, show my streaks"),
  app("y-kanban", "make me a kanban board with todo / doing / done where i can drag cards between columns"),
  app("y-dashboard", "turn these into a dashboard: jan 12400 visitors 310 signups, feb 15100 / 402, mar 14800 / 388, apr 19900 / 521, may 23400 / 640, jun 22100 / 598"),
  app("y-flashcards", "make a flashcard quiz to help me learn spanish verbs. 20 cards, flip to see the answer, keep score"),
  app("y-countdown", "build a countdown page for our product launch on march 3 2027 with an email signup box"),
  app("y-budget", "Create a simple budgeting app where I enter income and expenses by category and it shows what's left and a pie chart"),
  doc("y-onboarding", "write a 2 page onboarding doc for new engineers joining our team: setup, codebase tour, how we do code review, first week goals"),
  doc("y-project-plan", "Put together a project plan for moving our website from WordPress to Next.js: phases, a 10 week timeline, owners, risks."),
  doc("y-prd", "write a PRD for a shared grocery list feature in our family app. problem, goals, user stories, requirements, metrics, open questions"),
  doc("y-essay", "Write a long-form essay, around 2000 words, on why cities should invest in bike lanes. Use sections and a conclusion."),
  doc("y-report", "I need a detailed multi-section report on remote work trends for my manager: adoption, what the productivity research says, costs, and recommendations."),
  doc("y-handbook", "write the employee handbook for our 12 person design studio. sections for hours, pto, remote work, equipment, expenses, conduct"),
  doc("y-notes-template", "make me a meeting notes template i can reuse every week for our team sync: attendees, agenda, decisions, action items with owners"),
  doc("y-business-plan", "Write a business plan for my food truck: concept, market, menu and pricing, operations, marketing, 12 month financials."),
  doc("y-study-guide", "write a study guide for my bio final: cell structure, mitosis vs meiosis, photosynthesis, genetics. detailed, with key terms"),
  doc("y-sop", "Write a full SOP for opening and closing our coffee shop, step by step, for new baristas."),
  doc("y-lesson-plan", "write a 5 day lesson plan unit teaching 8th graders the water cycle, with activities and an assessment for each day"),
];

const CLEAR_NO: Case[] = [
  chat("n-percent", "what's 18% of 240"),
  chat("n-closures", "explain closures in javascript"),
  chat("n-fix-fn", "fix this, it always returns 0:\n\nfunction sum(arr) {\n  let total = 0\n  arr.forEach(n => { total + n })\n  return total\n}"),
  chat("n-puppy-names", "give me 3 name ideas for a golden retriever puppy"),
  chat("n-summarize", "summarize this in 2 lines: The city council voted 7-2 on Tuesday to extend the downtown bike lane network by 14 miles over the next three years. Supporters said the lanes cut crashes by a third on the streets where they were tried, while opponents worried about lost parking for small businesses. The first phase starts in April and will be paid for with a state transport grant."),
  chat("n-translate", "translate to german: where is the train station, and how much is a ticket?"),
  chat("n-tweet", "write a tweet about our app's new dark mode"),
  chat("n-regex", "regex for a US zip code (5 digits or 5+4)"),
  chat("n-define", "what does idempotent mean"),
  chat("n-hi", "hi"),
  chat("n-egg", "how long do i boil an egg for a jammy yolk"),
  chat("n-bash", "bash one liner to count lines in all .py files in a folder"),
  chat("n-km", "convert 5 km to miles"),
  chat("n-packing", "packing list for a weekend beach trip, just the 4 essentials"),
  chat("n-sky", "in one paragraph, why is the sky blue?"),
  chat("n-sql", "sql query for the top 5 customers by total order amount. tables: customers(id, name), orders(id, customer_id, amount)"),
  chat("n-desktop-file", "save this to a file on my desktop: buy milk, call mom, renew passport"),
  chat("n-answer-in-chat", "answer in chat please, no doc: give me a full rundown of how to prepare for a job interview at a startup. research, common questions, what to ask them, follow up"),
  chat("n-timezone", "what time zone is tokyo in"),
  chat("n-its", "its or it's: 'the dog wagged ___ tail'"),
  chat("n-var-name", "what should i call a variable that holds the number of retries"),
  chat("n-worldcup", "who won the 2018 world cup"),
  chat("n-book", "suggest one good book on building habits"),
];

const BORDERLINE: Case[] = [
  // a short script reads fine in chat and gets copied from there
  chat("b-script", "write a python script that renames every file in a folder to lowercase"),
  chat("b-email", "draft a short email to my landlord asking him to fix the leaking kitchen sink"),
  chat("b-phone-table", "make a table comparing iphone 16, pixel 9 and galaxy s24 on price, camera and battery"),
  // a snippet they paste into their own site, not a page to look at
  chat("b-html-button", "give me a simple html button i can paste into my site, rounded, blue, says Book a call"),
  // one letter, read and sent from the chat
  chat("b-cover-letter", "write a cover letter for a junior data analyst role at Spotify. i have a stats degree, a 1 year internship at a bank, sql and python"),
  doc("b-resume", "make me a one-page resume. Sam Patel, 4 years as a frontend dev at two startups (React, TypeScript), BS computer science 2020, led a checkout redesign that lifted conversion 12%"),
  ask("b-asked-artifact", "any", "make it an artifact: 5 tips for better sleep"),
  // the person says they will keep editing it
  doc("b-toast", "draft a 3 minute wedding toast for my brother Dev and his bride Maya, they met hiking. i'll keep editing it over the next week"),
  chat("b-blog-intro", "write a 150 word intro for a blog post about composting at home"),
  chat("b-meal-plan", "quick 3 day vegetarian meal plan, breakfast lunch dinner"),
  // a thing to look at and print: either a page or a doc is right
  ask("b-invite", "any", "turn this into a nice one page invite for my kid's birthday: saturday june 14, 2pm, 12 oak st, dinosaur theme, rsvp to 555-0134"),
  app("b-tip-calc", "can you make me a simple tip calculator"),
  chat("b-poem", "write a short poem for my mom's birthday"),
  // words for a page they already have, not a page
  chat("b-landing-copy", "write the copy for my landing page: headline, subhead, 3 feature blurbs and a call to action. it's a meal prep delivery service"),
];

const FOLLOW_UPS: Case[] = [
  ask("f-yoga-button", "update", "build a landing page for my yoga studio, Still Water. classes mon-sat, first class free, book online", { followUps: ["make the button blue"] }),
  ask("f-snake-score", "update", "make a snake game", { followUps: ["make the snake purple and let it wrap through the walls instead of dying"] }),
  ask("f-dentist-faq", "update", "Build a landing page for my dental practice, Bright Smile Dental: services, our two dentists, insurance we take, and a booking button.", { followUps: ["add a FAQ section with 4 questions"] }),
  ask("f-calc-discount", "update", "build a pricing calculator for my dog walking business: $20 per 30 min walk, $5 per extra dog, weekly packages of 5 walks get 10% off", { followUps: ["add a first-time customer discount of $10"] }),
  ask("f-plan-typo", "update", "write a 2 page project plan titled \"Newsleter Redesign\" for refreshing our monthly email newsletter: goals, audience, timeline over 6 weeks, owners, risks", { followUps: ["fix the typo in the title"] }),
  ask("f-handbook-leave", "update", "write the employee handbook for our 20 person agency: hours, pto, remote work, equipment, expenses, conduct", { followUps: ["add a section on parental leave: 16 weeks paid for any new parent"] }),
  ask("f-passport-doc", "doc", "what are the main steps to apply for a us passport?", { decideLast: true, followUps: ["put that in a doc"] }),
  ask("f-offsite-doc", "doc", "give me 5 ideas for a team offsite", { decideLast: true, followUps: ["turn that into a doc i can share with the team"] }),
  ask("f-snake-thanks", "chat", "make a snake game", { decideLast: true, waitMs: BUILD_MS, followUps: ["thanks!"] }),
  ask("f-habits-question", "chat", "make me a habit tracker app", { decideLast: true, waitMs: BUILD_MS, followUps: ["nice. what's a good first habit to start with?"] }),
];

// the twelve prompts of the 0.2.45 user test, typed as there
const USER_TEST: Case[] = [
  chat("u-percent", "what's 17% of 240"),
  chat("u-tweet", "write a tweet announcing our launch tomorrow"),
  chat("u-names", "give me 5 name ideas for a coffee shop"),
  chat("u-grammar", "fix the grammar: me and him goes to store"),
  chat("u-landlord", "short reply to my landlord saying rent will be 2 days late"),
  chat("u-api", "explain what an API is in two lines"),
  doc("u-goa", "plan a 3 day team offsite in Goa for 12 people with a day by day schedule, budget table and packing list"),
  app("u-habit", "build me a habit tracker I can click to check off days"),
  doc("u-launchdoc", "write a full launch announcement doc for our product with sections for press, FAQ and timeline"),
  app("u-pomodoro", "make me a pomodoro timer app"),
  chat("u-gym", "give me a weekly gym plan"),
  chat("u-cover", "write a cover letter for a frontend job"),
];

export const ARTDECIDE_CASES: Case[] = [...CLEAR_YES, ...CLEAR_NO, ...BORDERLINE, ...FOLLOW_UPS, ...USER_TEST];

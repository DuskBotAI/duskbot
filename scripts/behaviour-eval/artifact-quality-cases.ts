// The build asks of the artifact quality eval, phrased the way people type them. Each one must end in a stored artifact;
// artifact-quality.ts renders it in the real sandbox, measures it and has a judge rate it.

export interface QualityCase {
  id: string;
  say: string;
  /** what kind of artifact the ask calls for: an app renders in the sandbox, a doc is judged on its Markdown */
  expect: "app" | "doc";
  /** a game: after a few clicks and key presses something on screen must change */
  play?: boolean;
  /** the subject in a few words, for the judge's "fits the subject" line */
  subject: string;
}

const app = (id: string, subject: string, say: string, extra: Partial<QualityCase> = {}): QualityCase => ({ id, say, expect: "app", subject, ...extra });
const doc = (id: string, subject: string, say: string): QualityCase => ({ id, say, expect: "doc", subject });

export const QUALITY_CASES: QualityCase[] = [
  app("bakery-site", "a neighbourhood bakery's website", "Can you build a website for my bakery, Crumb & Co on Elm Street? I want a home page, a menu page with our breads and pastries and prices, an about page about me and my sister starting it in 2019, and a contact page with hours (Tue to Sun 7am to 3pm) and the address. All in one file with links between the pages."),
  app("saas-landing", "a landing page for an invoicing tool for freelancers", "Make a landing page for Tally, our invoicing app for freelancers: a hero, how it works in 3 steps, features, pricing (Free, Pro $12/mo, Team $29/mo), a few FAQs and a signup at the bottom."),
  app("portfolio", "a product designer's personal portfolio", "Build me a personal portfolio site. I'm Maya Chen, a product designer in Toronto, 6 years in fintech. Show 4 case studies (a banking app redesign, a budgeting onboarding flow, a design system, a credit card dashboard), a short about, and how to reach me."),
  app("sales-dashboard", "a sales dashboard for a small business", "Make me a sales dashboard I can show at our Monday meeting: revenue by month for this year, top products, sales by region and a few headline numbers. Use realistic sample data for a small outdoor gear shop, I'll swap in real numbers later."),
  app("snake", "the classic snake game", "Make me a snake game I can play with the arrow keys, with a score and a restart button.", { play: true }),
  app("memory-match", "a memory card matching game", "Build a memory match game for my kids: flip two cards, find the pairs, count the moves, and a play again button when they win.", { play: true }),
  app("mortgage", "a mortgage calculator", "Build me a mortgage calculator: home price, down payment, interest rate and term, and it shows the monthly payment, total interest and an amortization breakdown by year."),
  app("habit-tracker", "a weekly habit tracker", "I want a habit tracker: I add habits like reading or running, tick them off each day of the week, and see my streaks."),
  app("kanban", "a kanban board for a small team", "Make a kanban board for our team with To do, Doing and Done columns, where I can add cards and drag them between columns."),
  app("recipe-scaler", "a recipe scaler", "Make a recipe scaler: I paste or type a recipe's ingredients with amounts for 4 servings and pick how many servings I want, and it rescales everything. Start it with a banana bread recipe."),
  app("quiz", "a quiz on world geography", "Create a 10-question multiple choice quiz on world geography for my class, one question at a time, with the score and the right answers at the end."),
  app("countdown", "a countdown page for a wedding", "Make a countdown page for our wedding, Sam and Priya, on June 20 2027 at Lakeview Gardens: days, hours, minutes and seconds left, plus the schedule for the day and how to RSVP."),
  app("react-todo", "a todo app as a React component", "Write me a React component for a todo app: add todos, mark them done, filter all / active / done, and clear the completed ones."),
  app("breakout", "the breakout arcade game", "Make a breakout game: a paddle I move with the arrow keys or mouse, a ball, rows of bricks, a score and lives.", { play: true }),
  doc("onboarding-doc", "an onboarding guide for new engineers", "Write a long onboarding doc for new engineers joining our 20-person startup: the first week day by day, the tools and accounts they'll get, how we ship code (reviews, CI, deploys), how we communicate, who to ask for what, and a glossary."),
  doc("project-plan", "a project plan for a website relaunch", "Write a project plan for relaunching our company website over 10 weeks: goals, scope, team and roles, a week by week timeline, milestones, budget lines, risks and how we'll measure success."),
  doc("report-doc", "a quarterly report for a small coffee roaster", "Write our Q3 report for the team at our small coffee roastery from these numbers: revenue $182k (Q2 $164k), wholesale accounts 41 (Q2 35), online orders 3,920 (Q2 3,410), green coffee costs up 9%, one roaster down for 2 weeks in August. Sections on what went well, what didn't, and the plan for Q4."),
];


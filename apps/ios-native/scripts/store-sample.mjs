// The invented chats the App Store screenshots show. Real turns on the fixture: `ask` is sent and the fake engine
// answers with `reply`. Nobody here is a real person, business or account.
export const BOTS = [
  {
    name: "Basil", color: "green", body: "ribbit",
    turns: [["Find a weekend recipe for four, no nuts", "**Lemon chicken with potatoes**, one pan, about an hour.\n\nI put the shopping list in your notes, and left out the pesto because it has pine nuts."]],
  },
  {
    name: "Tally", color: "yellow", body: "cheep",
    turns: [["How much did we spend on food this month?", "$612 so far, about $90 under last month. Most of it is groceries, and takeout is down by half."]],
  },
  {
    name: "Quill", color: "orange", body: "loaf",
    turns: [["Write a short toast for Sam's leaving drinks", "Here's one:\n\n> To Sam, who fixed every printer, remembered every birthday, and never once replied all. We'll miss you."]],
  },
  {
    name: "Pip", color: "blue", body: "pip",
    turns: [
      ["Can you plan a rainy Saturday for the kids?", "Three ideas, all indoors:\n\n1. **Science museum**, quiet before 11\n2. **Baking**, you have everything for scones\n3. **Library story hour** at 2:30\n\nWant me to put one on the calendar?"],
      ["The museum, please", "Done. **Science museum**, Saturday at 10:00, with a reminder at 9:15."],
    ],
  },
  {
    name: "Echo", color: "pink", body: "mochi",
    turns: [["Anything urgent in my inbox?", "Just one. Maya wants to know if Thursday at 3 still works. I filed the rest."]],
    waiting: { ask: "Print the agenda for Thursday", tool: "Bash", input: { command: "lp agenda.pdf", description: "Print the agenda" } },
  },
  {
    name: "Nova", color: "purple", body: "kit", pinned: true, lead: true,
    turns: [
      ["Morning! What needs me today?", "Morning. Three things:\n\n1. **Sign the lease**, it's in your inbox\n2. Two invoices to approve, $1,240 in total\n3. Priya asked about Thursday, and I drafted a reply\n\nWant me to send it?"],
      ["Yes, send it. And move my 4pm to Friday", "Done. Priya has the reply, and your 4pm is now Friday at 4."],
    ],
  },
];

/** The first member leads the room and answers; the others answer when named. */
export const ROOM = {
  name: "Lisbon trip",
  members: ["Pip", "Tally"],
  turns: [
    ["Lisbon in May! What would a long weekend look like?", "Friday to Monday works best. Alfama on foot the first day, then Sintra by train on Sunday."],
    ["@Tally what would that cost each?", "About $910 each with flights and the flat. That's under the budget you set."],
  ],
};

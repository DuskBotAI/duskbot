// Three directions for a Files tab of everything the bots made, behind the picker. Query: ?v=1..3&theme=light|dark&bare=1
import { createRoot } from "react-dom/client";
import "../font-faces.css";
import "../styles.css";
import "./files-lab.css";
import { DayBook } from "./files-lab/DayBook";
import { Finder } from "./files-lab/Finder";
import { Piles } from "./files-lab/Piles";
import { ProtoPicker } from "./proto-picker";

createRoot(document.getElementById("root")!).render(
  <ProtoPicker variants={[
    { name: "Day book", render: () => <DayBook /> },
    { name: "Piles", render: () => <Piles /> },
    { name: "Finder", render: () => <Finder /> },
  ]} />,
);

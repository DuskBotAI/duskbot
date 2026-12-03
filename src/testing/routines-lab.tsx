// Three directions for seeing and editing chained routines, behind the picker. Query: ?v=1..3&theme=light|dark&bare=1
import { createRoot } from "react-dom/client";
import "../font-faces.css";
import "../styles.css";
import "./routines-lab.css";
import { LabFrame } from "./lab-frame";
import { ProtoPicker } from "./proto-picker";
import { Recipe } from "./routines-lab/Recipe";
import { Relay } from "./routines-lab/Relay";
import { Score } from "./routines-lab/Score";

createRoot(document.getElementById("root")!).render(
  <ProtoPicker variants={[
    { name: "Score", render: () => <LabFrame place="routines"><Score /></LabFrame> },
    { name: "Recipe", render: () => <LabFrame place="routines"><Recipe /></LabFrame> },
    { name: "Relay", render: () => <LabFrame place="routines"><Relay /></LabFrame> },
  ]} />,
);

import { createRoot } from "react-dom/client";
import { PairPage } from "../../src/pair/PairPage";
import { applySkin } from "../../src/lib/skins";
import "../../src/font-faces.css";
import "../../src/styles.css";

const params = new URLSearchParams(location.search);
applySkin(params.get("skin") === "light" ? "grok" : "grok-dark");
const baselineModule = "/.dusk-scratch/PairPageBefore.tsx";
const Component = params.has("baseline")
  ? (await import(/* @vite-ignore */ baselineModule)).PairPage
  : PairPage;
createRoot(document.getElementById("root")!).render(<Component initialCode={null} />);

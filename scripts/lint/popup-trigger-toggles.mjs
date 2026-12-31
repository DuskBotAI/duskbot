const POPUPS = new Set(["menu", "listbox", "true"]);

const attributeNamed = (element, name) =>
  element.attributes.find((attribute) => attribute.type === "JSXAttribute" && attribute.name.name === name);

const literalValue = (attribute) => {
  if (attribute.value === null) return "true";
  const value = attribute.value.type === "JSXExpressionContainer" ? attribute.value.expression : attribute.value;
  return value.type === "Literal" ? String(value.value) : null;
};

const onlyCall = (handler) => {
  if (handler?.type !== "ArrowFunctionExpression" && handler?.type !== "FunctionExpression") return null;
  const { body } = handler;
  const only = body.type !== "BlockStatement" ? body : body.body.length === 1 && body.body[0].type === "ExpressionStatement" ? body.body[0].expression : null;
  return only?.type === "CallExpression" ? only : null;
};

const opensOnly = (onClick) => {
  const call = onClick?.value?.type === "JSXExpressionContainer" ? onlyCall(onClick.value.expression) : null;
  return call?.arguments.length === 1 && call.arguments[0].type === "Literal" && call.arguments[0].value === true;
};

const WHY = "A menu that closes on an outside press closes on this button's mousedown, then its click opens it again, so the press does nothing and the renderer smoke's dead-clicks leg fails.";

export const popupTriggerToggles = {
  meta: {
    type: "problem",
    docs: { description: "A button that opens a menu or listbox also closes it." },
    messages: {
      expanded: `This button opens a popup but has no aria-expanded. ${WHY} Pass the open state to aria-expanded, make onClick close an open popup, and leave this button out of the popup's outside-press handler (usePopoverDismiss with a root that contains the button does that).`,
      opensOnly: `This button only ever opens its popup. ${WHY} Toggle it: onClick={() => setOpen((open) => !open)}, and leave this button out of the popup's outside-press handler.`,
    },
  },
  create: (context) => ({
    JSXOpeningElement(node) {
      const popup = attributeNamed(node, "aria-haspopup");
      if (!popup || !POPUPS.has(literalValue(popup))) return;
      const spread = node.attributes.some((attribute) => attribute.type === "JSXSpreadAttribute");
      if (!attributeNamed(node, "aria-expanded") && !spread) context.report({ node: popup, messageId: "expanded" });
      const onClick = attributeNamed(node, "onClick");
      if (opensOnly(onClick)) context.report({ node: onClick, messageId: "opensOnly" });
    },
  }),
};

export default { meta: { name: "dusk" }, rules: { "popup-trigger-toggles": popupTriggerToggles } };

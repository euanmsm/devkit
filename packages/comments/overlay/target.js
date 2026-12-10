// ============================================================================
// Comment Targets
// ============================================================================
//
// Ties a comment to its element: a short selector and a text snippet when it
// is made, and finding the element again from them when the page has changed.

import { isOverlayNode } from './shared.js';

/**
 * Builds a short selector, anchored on the nearest id or unique class above the element.
 *
 * @param el - The element
 * @returns A selector such as ".page-header__title" or ".card__card > div:nth-of-type(2)"
 */
export function selectorFor(el) {
  const steps = [];
  let node = el;
  while (node && node !== document.body) {
    const anchor = anchorFor(node);
    if (anchor) return [anchor, ...steps].join(' > ');
    steps.unshift(positionStep(node));
    node = node.parentElement;
  }
  return ['body', ...steps].join(' > ');
}

/**
 * Takes the snippet of an element's text stored with a comment.
 *
 * @param el - The element
 * @returns Its trimmed text with spaces collapsed, at most 60 characters
 */
export function snippetOf(el) {
  return normalText(el).slice(0, SNIPPET_LENGTH);
}

/**
 * Finds a comment's element by its selector, then by its text snippet.
 *
 * @param comment - The comment to place
 * @returns The element, or null when the comment is detached
 */
export function findTarget(comment) {
  const bySelector = querySafely(comment.selector);
  if (bySelector && normalText(bySelector).includes(comment.text))
    return bySelector;
  if (!comment.text) return null;
  return smallestWithText(comment.text);
}

/**
 * Labels an element for the hover box: its tag, first class and size.
 *
 * @param el - The element
 * @returns A label such as "button.button__primary 112×32"
 */
export function describeElement(el) {
  const name = [...el.classList].find((c) => !c.startsWith('mk-'));
  const rect = el.getBoundingClientRect();
  return `${el.tagName.toLowerCase()}${name ? `.${name}` : ''}  ${Math.round(rect.width)}×${Math.round(rect.height)}`;
}

// ---- Helpers ----------------------------------------------------------------

const SNIPPET_LENGTH = 60;

/**
 * Names an element by its id or a class no other element has.
 *
 * @param node - The element
 * @returns A step such as "#main" or ".page-header__title", or null when neither is unique
 */
function anchorFor(node) {
  if (
    node.id &&
    !node.id.startsWith('mk-') &&
    countMatches(`#${CSS.escape(node.id)}`) === 1
  ) {
    return `#${CSS.escape(node.id)}`;
  }
  const unique = [...node.classList].find(
    (c) => !c.startsWith('mk-') && countMatches(`.${CSS.escape(c)}`) === 1,
  );
  return unique ? `.${CSS.escape(unique)}` : null;
}

/**
 * Counts the mockup elements a selector matches.
 *
 * @param selector - A selector
 * @returns How many elements outside the overlay match it
 */
function countMatches(selector) {
  return [...document.querySelectorAll(selector)].filter(
    (el) => !isOverlayNode(el),
  ).length;
}

/**
 * Names an element by its tag and its place among siblings of the same tag.
 *
 * @param node - The element
 * @returns A step such as "section" or "div:nth-of-type(3)"
 */
function positionStep(node) {
  const tag = node.tagName.toLowerCase();
  const siblings = [...node.parentElement.children].filter(
    (s) => s.tagName === node.tagName,
  );
  return siblings.length > 1
    ? `${tag}:nth-of-type(${siblings.indexOf(node) + 1})`
    : tag;
}

/**
 * Reads an element's text, trimmed and with runs of spaces collapsed.
 *
 * @param el - The element
 * @returns The text
 */
function normalText(el) {
  return el.textContent.replace(/\s+/g, ' ').trim();
}

/**
 * Runs a selector, treating an invalid one or an overlay match as no match.
 *
 * @param selector - The stored selector
 * @returns The first matching mockup element, or null
 */
function querySafely(selector) {
  try {
    const el = document.querySelector(selector);
    return el && !isOverlayNode(el) ? el : null;
  } catch {
    return null;
  }
}

/**
 * Finds the smallest mockup element whose text is the snippet.
 *
 * @param text - The stored snippet
 * @returns The element with the fewest descendants, or null
 */
function smallestWithText(text) {
  const matches = [...document.body.querySelectorAll('*')].filter(
    (el) =>
      !isOverlayNode(el) &&
      !el.matches('script, style') &&
      textMatches(el, text),
  );
  matches.sort(
    (a, b) =>
      a.getElementsByTagName('*').length - b.getElementsByTagName('*').length,
  );
  return matches[0] ?? null;
}

/**
 * Tells whether an element's text is the snippet, or starts with a cut-off one.
 *
 * @param el - The element
 * @param text - The stored snippet
 * @returns True when the element's text matches
 */
function textMatches(el, text) {
  const own = normalText(el);
  return (
    own === text || (text.length === SNIPPET_LENGTH && own.startsWith(text))
  );
}

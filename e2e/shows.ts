import { expect, type Page } from "@playwright/test";

/** Waits until the large view shows a scene, such as `person` or `diver 2`. */
export const shows = (page: Page, scene: string) =>
  expect(page.locator("hito-people").first()).toHaveAttribute("data-shows", new RegExp(`^${scene}`), { timeout: 60_000 });

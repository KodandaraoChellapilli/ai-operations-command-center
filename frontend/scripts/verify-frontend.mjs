import { chromium } from "playwright";

const frontendUrl = "http://localhost:5173";
const backendUrl = "http://localhost:8000";

const publicRoutes = ["/", "/about", "/contact", "/privacy", "/terms", "/security", "/login", "/register"];
const protectedRoutes = [
  "/dashboard",
  "/assistant",
  "/documents",
  "/knowledge-base",
  "/agents",
  "/workflows",
  "/analytics",
  "/users",
  "/billing",
  "/notifications",
  "/settings",
];

async function registerUser() {
  const payload = {
    name: "Frontend Verifier",
    email: `frontend_verify_${Date.now()}@example.com`,
    password: "SecurePass123!",
    organization_name: `Frontend Verify Org ${Date.now()}`,
  };

  const response = await fetch(`${backendUrl}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to register test user: ${response.status}`);
  }

  const json = await response.json();
  return json.access_token;
}

async function verifyRoutes(routes, token) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const results = [];

  if (token) {
    await context.addInitScript((accessToken) => {
      window.localStorage.setItem("aocc_access_token", accessToken);
    }, token);
  }

  for (const route of routes) {
    const runtimeErrors = [];
    const consoleErrors = [];

    const onPageError = (err) => runtimeErrors.push(String(err));
    const onConsole = (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    };
    page.on("pageerror", onPageError);
    page.on("console", onConsole);

    let status = "Working";
    let remaining = [];
    let imagesLoaded = false;
    let responsiveOk = false;
    let routeReached = false;

    try {
      await page.goto(`${frontendUrl}${route}`, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForTimeout(300);
      routeReached = page.url().includes(route) || (route === "/" && page.url() === `${frontendUrl}/`);

      if (!routeReached && protectedRoutes.includes(route)) {
        remaining.push("Route redirected (likely auth hydration delay).");
        status = "Partial";
      }

      imagesLoaded = await page.evaluate(() =>
        Array.from(document.images).every((image) => image.complete && image.naturalWidth > 0),
      );
      if (!imagesLoaded) {
        remaining.push("Some images failed to load.");
        status = "Partial";
      }

      // Responsive quick-check: desktop + mobile viewport should not overflow horizontally.
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.waitForTimeout(100);
      const desktopFits = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );

      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(100);
      const mobileFits = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
      responsiveOk = desktopFits && mobileFits;

      if (!responsiveOk) {
        remaining.push("Responsive overflow detected.");
        status = "Partial";
      }

      const buttonIssues = await page.evaluate(() => {
        const issues = [];
        for (const button of Array.from(document.querySelectorAll("button"))) {
          const text = (button.textContent || "").trim().toLowerCase();
          const title = (button.getAttribute("title") || "").trim().toLowerCase();
          if (button.disabled && !(text.includes("coming soon") || title.includes("coming soon"))) {
            issues.push(`Disabled button missing Coming Soon label: "${button.textContent?.trim()}"`);
          }
        }
        return issues;
      });

      if (buttonIssues.length > 0) {
        remaining = remaining.concat(buttonIssues);
        status = "Partial";
      }
    } catch (error) {
      status = "Broken";
      remaining.push(error instanceof Error ? error.message : "Unknown navigation failure.");
    } finally {
      page.off("pageerror", onPageError);
      page.off("console", onConsole);
    }

    if (runtimeErrors.length > 0) {
      status = "Broken";
      remaining.push(`Runtime errors: ${runtimeErrors.join(" | ")}`);
    }
    if (consoleErrors.length > 0) {
      status = status === "Broken" ? "Broken" : "Partial";
      remaining.push(`Console errors: ${consoleErrors.join(" | ")}`);
    }

    results.push({
      route,
      status,
      backendConnected: protectedRoutes.includes(route) ? "Yes" : "No",
      remainingWork: remaining.length > 0 ? remaining.join("; ") : "None",
      routeReached,
      imagesLoaded,
      responsiveOk,
    });
  }

  await browser.close();
  return results;
}

async function verifySidebarNavigation(token) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.addInitScript((accessToken) => {
    window.localStorage.setItem("aocc_access_token", accessToken);
  }, token);
  const page = await context.newPage();
  const navResults = [];
  await page.goto(`${frontendUrl}/dashboard`, { waitUntil: "networkidle", timeout: 60000 });

  const links = await page.$$eval("aside nav a", (elements) =>
    elements.map((element) => ({
      href: element.getAttribute("href") || "",
      label: (element.textContent || "").trim(),
    })),
  );

  for (const link of links) {
    await page.click(`aside nav a[href="${link.href}"]`);
    await page.waitForLoadState("networkidle");
    const ok = page.url().includes(link.href);
    navResults.push({ href: link.href, label: link.label, ok });
  }

  await browser.close();
  return navResults;
}

const token = await registerUser();
const publicResults = await verifyRoutes(publicRoutes, null);
const protectedResults = await verifyRoutes(protectedRoutes, token);
const navResults = await verifySidebarNavigation(token);

console.log(
  JSON.stringify(
    {
      publicResults,
      protectedResults,
      navResults,
    },
    null,
    2,
  ),
);

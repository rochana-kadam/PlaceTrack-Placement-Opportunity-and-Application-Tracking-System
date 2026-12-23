const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("application detail renders a company mark from API data without a global opportunity", async () => {
  const elements = new Map();
  const document = {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, { hidden: false, textContent: "", dataset: {}, innerHTML: "", handlers: {}, addEventListener(name, handler) { this.handlers[name] = handler; } });
      return elements.get(selector);
    },
  };
  const record = {
    id: 42,
    application_id: "APP-2026-ABC12345",
    company: "Acme Corporation",
    job_title: "Backend Developer",
    job_type: "Full-time",
    applied_at: "2026-12-22T10:00:00Z",
    status: "Assessment",
    history: [{ status: "Applied", created_at: "2026-12-22T10:00:00Z" }],
  };
  const window = {
    PlaceTrackAuth: { read: () => ({ authenticated: true }) },
    PlaceTrackAPI: { applications: async () => [record] },
    location: { search: "?applicationId=APP-2026-ABC12345" },
    confirm: () => true,
  };
  const source = fs.readFileSync(path.join(__dirname, "../js/pages/student-application-details.js"), "utf8");
  const result = vm.runInNewContext(source, { window, document, URLSearchParams, Intl, Date, String, Array });
  await result;
  assert.equal(elements.get("#details-company-mark").textContent, "AC");
  assert.equal(elements.get("#details-company").textContent, "Acme Corporation");
  assert.equal(elements.get("#application-actions").hidden, false);
  assert.equal(elements.get("#application-withdraw").disabled, undefined);
});

test("withdraw action opens the HTML dialog and calls the numeric endpoint on confirm", async () => {
  const elements = new Map();
  const makeEl = () => ({
    hidden: false,
    open: false,
    textContent: "",
    dataset: {},
    innerHTML: "",
    handlers: {},
    addEventListener(name, handler) { this.handlers[name] = handler; },
    showModal() { this.open = true; },
    close() { this.open = false; },
  });
  const record = { id: 42, application_id: "APP-42", company: "Acme", job_title: "Developer", status: "Applied", source_status: "Applied", history: [] };
  let requestArgs, destination;
  const window = {
    PlaceTrackAuth: { read: () => ({ authenticated: true }) },
    PlaceTrackAPI: { applications: async () => [record], request: async (...args) => { requestArgs = args; } },
    location: { search: "?applicationId=APP-42", pathname: "/student-application-details.html", set href(value) { destination = value; } },
  };
  const document = { querySelector(selector) { if (!elements.has(selector)) elements.set(selector, makeEl()); return elements.get(selector); } };
  const source = fs.readFileSync(path.join(__dirname, "../js/pages/student-application-details.js"), "utf8");
  await vm.runInNewContext(source, { window, document, URLSearchParams, Intl, Date, String, Array });
  elements.get("#application-withdraw").handlers.click();
  assert.equal(elements.get("#withdraw-dialog").open, true);
  assert.equal(elements.get("#withdraw-dialog-role").textContent, "Developer at Acme");
  assert.equal(requestArgs, undefined);
  elements.get("#cancel-withdraw").handlers.click();
  assert.equal(elements.get("#withdraw-dialog").open, false);
  assert.equal(requestArgs, undefined);
  elements.get("#application-withdraw").handlers.click();
  await elements.get("#confirm-withdraw").handlers.click();
  assert.equal(requestArgs[0], "/student/applications/42/withdraw");
  assert.equal(requestArgs[1].method, "PATCH");
  assert.equal(elements.get("#withdraw-dialog").open, false);
  assert.match(destination, /applicationId=APP-42/);
  assert.match(destination, /withdrawn=1/);
});

import { describe, expect, it } from "vitest";
import { buildCvProfile, rankJobs, scoreJob } from "./cv-match";

const devCv = `
Amina Juma. Software Developer with 4 years building web applications.
Skills: JavaScript, TypeScript, React, Node.js, PostgreSQL, REST APIs, Git, Docker.
Built an inventory system for retail shops. Managing database design and writing unit tests.
Led a small team of developers. Education: BSc Computer Science.
`;

const accountantCv = `
Juma Hassan. Accountant with 6 years in bookkeeping and financial reporting.
Skills: QuickBooks, Excel, payroll, tax returns, budgeting, accounts payable, accounts receivable.
Prepared monthly management accounts and audit schedules. CPA Part II.
`;

const jobs = [
  {
    title: "Senior React Developer",
    tags: ["react", "typescript", "frontend", "web"],
    description: "We are hiring a developer to build web applications with React, TypeScript and REST APIs.",
  },
  {
    title: "Accountant",
    tags: ["accounting", "excel", "quickbooks"],
    description: "Prepare monthly accounts, payroll, tax returns and support the annual audit.",
  },
  {
    title: "Customer Support Agent",
    tags: ["support", "chat"],
    description: "Answer customer questions by chat and email.",
  },
  { title: "Data Entry Clerk", tags: null, description: null },
];

describe("buildCvProfile", () => {
  it("returns null for text with too few useful words", () => {
    expect(buildCvProfile("hello world")).toBeNull();
    expect(buildCvProfile("")).toBeNull();
  });
  it("keeps technical terms such as c++ and node.js", () => {
    const p = buildCvProfile("I write C++ and Node.js services with PostgreSQL, Docker, Redis, Kafka and Git daily");
    expect(p?.terms.has("c++")).toBe(true);
    expect(p?.terms.has("node.js")).toBe(true);
  });
});

describe("rankJobs", () => {
  it("puts the developer job first for a developer CV", () => {
    const p = buildCvProfile(devCv)!;
    const ranked = rankJobs(jobs, p);
    expect(ranked[0].job.title).toBe("Senior React Developer");
    expect(ranked[0].match.score).toBeGreaterThan(50);
    expect(ranked[0].match.terms.length).toBeGreaterThan(0);
  });
  it("puts the accountant job first for an accountant CV", () => {
    const p = buildCvProfile(accountantCv)!;
    expect(rankJobs(jobs, p)[0].job.title).toBe("Accountant");
  });
  it("scores unrelated jobs low", () => {
    const p = buildCvProfile(devCv)!;
    expect(scoreJob(jobs[2], p).score).toBeLessThan(15);
  });
  it("scores a sparse title-only job below a job with full details that matches equally well", () => {
    const p = buildCvProfile(devCv + " data entry")!;
    const sparse = scoreJob(jobs[3], p).score;
    const rich = scoreJob(jobs[0], p).score;
    expect(sparse).toBeLessThan(rich);
    expect(sparse).toBeLessThan(90);
  });
  it("keeps original order for equal scores", () => {
    const p = buildCvProfile(devCv)!;
    const same = [
      { title: "Zzz one", tags: [], description: "" },
      { title: "Zzz two", tags: [], description: "" },
    ];
    expect(rankJobs(same, p).map((r) => r.job.title)).toEqual(["Zzz one", "Zzz two"]);
  });
});

import { test, expect, type Locator, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { CHROME_EXTENSION_STATS, CLAWHUB_DOWNLOAD_STATS, OPEN_SOURCE_CONTRIBUTIONS, OPEN_SOURCE_PROJECTS } from '../constants';
import featuredProjects from '../data/selected-projects.json' with { type: 'json' };

test('private reviews, agent notes and validation downloads are not served', async ({ request }) => {
  for (const route of ['/docs/oss-validation/', '/docs/oss-validation/status.json',
    '/docs/oss-validation/results.json', '/docs/oss-validation/datarepo-release.json',
    '/docs/oss-validation/artifacts/blueos-ordinary.zip', '/docs/codex/workflow.md']) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(404);
  }
});

const clawHubDownloadTotal = CLAWHUB_DOWNLOAD_STATS.reduce((sum, stat) => sum + stat.downloads, 0);
const clawHubDownloadText = clawHubDownloadTotal.toLocaleString('en-US');
const clawHubSkillCount = CLAWHUB_DOWNLOAD_STATS.length;

const gotoPortfolio = async (page: Page) => {
  const baseUrl = process.env.PLAYWRIGHT_BASE_URL || '';
  const isCloudflare = baseUrl.includes('pages.dev');
  const expectedPath = isCloudflare ? '/' : '/';

  const response = await page.goto(expectedPath, { waitUntil: 'domcontentloaded' });
  if (isCloudflare && response && response.status() >= 400) {
    await page.goto('/docs/', { waitUntil: 'domcontentloaded' });
  }
  // The static fallback is replaced when React mounts; interact with the live app.
  await expect(page.locator('.site-layout')).toBeVisible({ timeout: 15000 });
};

const openArchive = async (page: Page) => {
  const archive = page.locator('#project-archive');
  if (!(await archive.evaluate((node: HTMLDetailsElement) => node.open))) {
    await archive.locator(':scope > summary').click();
  }
  await expect(page.getByLabel('Search projects')).toBeVisible();
};

const gotoStandalone = async (page: Page, slug: string) => {
  const baseUrl = process.env.PLAYWRIGHT_BASE_URL || '';
  const [rawPath, rawQuery = ''] = slug.split('?');
  const standalonePath = rawPath.replace(/^\/|\/$/g, '');
  const suffix = rawQuery ? `?${rawQuery}` : '';
  const candidates = baseUrl.includes('pages.dev')
    ? [`/${standalonePath}/${suffix}`, `/docs/${standalonePath}/${suffix}`]
    : [`/docs/${standalonePath}/${suffix}`, `/${standalonePath}/${suffix}`, `/public/${standalonePath}/${suffix}`];

  for (const candidate of candidates) {
    const response = await page.goto(candidate, { waitUntil: 'domcontentloaded' });
    if (!response || response.status() < 400) {
      return;
    }
  }

  throw new Error(`Unable to load standalone page for slug "${slug}"`);
};

const resumePath = () => {
  const baseUrl = process.env.PLAYWRIGHT_BASE_URL || '';
  return baseUrl.includes('pages.dev')
    ? '/resume/zakhar-pashkin-senior-ml-engineer.pdf'
    : '/docs/resume/zakhar-pashkin-senior-ml-engineer.pdf';
};

const requestFirstOk = async (page: Page, paths: string[]) => {
  for (const candidate of paths) {
    const response = await page.request.get(candidate);
    if (response.status() < 400) return response;
  }

  throw new Error(`No request candidate returned OK: ${paths.join(', ')}`);
};

test('LigninQC exposes its report, runnable release and matching download checksum', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await gotoStandalone(page, 'projects/ligninqc-reproducible-scientific-research-workflows');
    const actions = page.getByRole('navigation', { name: 'Research workflow actions' });
    const report = actions.getByRole('link', { name: 'Read the scientific report', exact: true });
    await expect(report).toBeVisible();
    const bounds = await report.boundingBox();
    expect(bounds && bounds.y + bounds.height).toBeLessThan(900);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await actions.getByRole('link', { name: 'Run the cases', exact: true }).click();
    await expect(page.locator('#run-cases')).toContainText('python3 -m ligninqc reproduce --out results');
    await expect(page.locator('#run-cases')).toContainText('python3 -m ligninqc verify');
  }

  const actions = page.getByRole('navigation', { name: 'Research workflow actions' });
  const fetchAction = async (label: string) => {
    const href = await actions.getByRole('link', { name: label, exact: true }).getAttribute('href');
    expect(href).toMatch(/^https:\/\/zack-dev-cm\.github\.io\/docs\/ligninqc\/2026-09-05\//);
    const url = new URL(href!);
    const response = await page.request.get(url.pathname);
    expect(response.status()).toBe(200);
    return { url, response };
  };
  const { response: report } = await fetchAction('Read the scientific report');
  const reportHtml = await report.text();
  expect(reportHtml).toMatch(/<html\b/i);
  expect(reportHtml).toMatch(/<table\b/i);
  const { url: archiveUrl, response: archive } = await fetchAction('Download the offline package');
  const archiveBytes = await archive.body();
  expect(archiveBytes.subarray(0, 4).toString('hex')).toBe('504b0304');
  const { response: checksum } = await fetchAction('Verify the download');
  const archiveName = archiveUrl.pathname.split('/').at(-1)!;
  const entry = (await checksum.text()).split(/\r?\n/).find((line) => line.trim().endsWith(archiveName));
  expect(entry).toBeTruthy();
  expect(entry!.trim().split(/\s+/)[0]).toBe(createHash('sha256').update(archiveBytes).digest('hex'));
  const { url: sourceUrl } = await fetchAction('Inspect the source tables');
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(sourceUrl.pathname);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.locator('table')).toHaveCount(3);
    await page.getByRole('link', { name: 'Chemical states', exact: true }).click();
    await expect(page.locator('#lauberte-states')).toBeVisible();
    expect(await page.locator('img').evaluateAll((images) => images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  }
});

test('new case studies expose loaded, inspectable figures on mobile and desktop', async ({ page }, testInfo) => {
  const slugs = [
    'document-ai',
    'construction-document-intelligence', 'agnitra-ml-profiling-optimization',
    'calorio-ai-nutrition-service', 'ligninqc-reproducible-scientific-research-workflows',
    'dermaself-flutter-skin-analysis-app', 'multimodal-video-search-platform',
    'sectioncheck-image-registration-review',
    'aac-search-visibility-diagnostic', 'watchlens', 'idlelens'
  ];
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const slug of slugs) {
      await gotoStandalone(page, `projects/${slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('link', { name: 'Zakhar Pashkin portfolio' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Portfolio navigation' })).toBeVisible();
      const figures = page.locator('figure');
      expect(await figures.count()).toBeGreaterThan(0);
      for (const figure of await figures.all()) {
        await figure.scrollIntoViewIfNeeded();
        await expect(figure.locator('figcaption')).not.toBeEmpty();
        const video = figure.locator('video');
        if (await video.count()) {
          await expect(video).toHaveAttribute('controls', '');
          await expect(video).toHaveAttribute('preload', 'none');
          const poster = await video.getAttribute('poster');
          expect(poster).toBeTruthy();
          expect((await page.request.get(poster!)).ok()).toBe(true);
          await video.evaluate(async (node: HTMLVideoElement) => { await node.play(); node.pause(); });
          await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.videoWidth)).toBeGreaterThan(0);
        } else {
          const img = figure.locator('img');
          await expect.poll(() => img.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
          await expect(figure.getByRole('link', { name: /Open full-size figure/ })).toBeVisible();
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: testInfo.outputPath(`${slug}-${width}.png`), fullPage: true });
    }
  }
});

test('private engineering experience has no public project assets or download links', async ({ page }, testInfo) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await gotoStandalone(page, 'projects/engineering-drawing-cad-analysis');
    await expect(page.getByRole('article')).toContainText('private company R&D');
    await expect(page.locator('figure')).toHaveCount(0);
    await expect(page.locator('a[href*="/artifacts/"], a[href*="cad-analytic-fixture"], a[href*="point-cloud-room"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath(`engineering-summary-${width}.png`), fullPage: true });
  }
  for (const asset of [
    'artifacts/point-cloud-room-demo/synthetic-room.xyz',
    'artifacts/point-cloud-room-demo/semantic-model.json',
    'artifacts/point-cloud-room-demo/floor-plan.svg',
    'images/point-cloud-room-workflow-v1.webp',
    'images/cad-analytic-fixture-hlr-source.svg',
  ]) {
    const response = await page.request.get(`/docs/${asset}`);
    expect(response.status(), asset).toBe(404);
  }
});

test('featured visuals and the current role remain clear at responsive widths', async ({ page }, testInfo) => {
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await gotoPortfolio(page);
    await expect(page.locator('.career-row__current')).toHaveCount(1);
    await expect(page.locator('.career-row').filter({ hasText: 'Riverstart' }).locator('.career-row__current')).toBeVisible();
    const featured = page.locator('#featured');
    for (const img of await featured.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
    }
    await featured.getByRole('heading', { name: 'Systems, tools, and products' }).click();
    await featured.screenshot({ path: testInfo.outputPath(`selected-work-${width}.png`) });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    await expect(page.getByRole('searchbox', { name: 'Search portfolio work' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath(`portfolio-hero-${width}.png`) });
  }
});

test('SEO and answer-engine signals stay focused above the fold', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoPortfolio(page);

  await expect(page).toHaveTitle('Zakhar Pashkin | Senior ML Engineer - Computer Vision & Agentic AI');
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText('Zakhar Pashkin.');
  await expect(page.locator('.hero__role')).toHaveText('Senior ML Engineer');
  await expect(h1).toBeInViewport();

  const layout = await page.evaluate(() => {
    const intro = document.getElementById('intro');
    const experience = document.getElementById('experience');
    const heading = document.querySelector('h1');
    if (!intro || !experience || !heading) return null;
    return {
      introTop: intro.getBoundingClientRect().top,
      experienceTop: experience.getBoundingClientRect().top,
      h1Top: heading.getBoundingClientRect().top,
      viewportHeight: window.innerHeight,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
  expect(layout).not.toBeNull();
  if (!layout) throw new Error('Missing SEO layout metrics');
  expect(layout.introTop).toBeLessThan(layout.experienceTop);
  expect(layout.h1Top).toBeLessThan(layout.viewportHeight * 0.35);
  expect(layout.overflow).toBeLessThanOrEqual(4);

  const heroCopy = await page.locator('#intro').innerText();
  expect(heroCopy).toMatch(/Computer vision/i);
  expect(heroCopy).toMatch(/Document AI/i);
  await expect(page.locator('#intro .hero__eyebrow')).toHaveText('Computer vision · Document AI · ML software');
  expect(heroCopy).not.toMatch(/Riverstart/i);
  expect(heroCopy).not.toMatch(/daily active|case.stud(?:y|ies).*\d|ClawHub|downloads across/i);
  await expect(page.locator('#intro').getByRole('link', { name: 'Selected work' })).toBeInViewport();
  await expect(page.locator('#intro').getByRole('link', { name: 'Download resume' })).toBeInViewport();

  const metaDescription = (await page.locator('meta[name="description"]').getAttribute('content')) || '';
  expect(metaDescription.length).toBeGreaterThan(80);
  expect(metaDescription.length).toBeLessThanOrEqual(170);
  expect(metaDescription).toMatch(/computer vision/i);
  expect(metaDescription).toMatch(/document AI|OCR|segmentation|multimodal/i);
  await expect(page.locator('meta[name="keywords"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://zack-dev-cm.github.io/');

  const sitemapResponse = await requestFirstOk(page, ['/docs/sitemap.xml', '/sitemap.xml']);
  const sitemap = await sitemapResponse.text();
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const projectLocs = locs.filter((url) => /\/projects\/[^/]+\/$/i.test(url));
  expect(locs.length).toBeGreaterThanOrEqual(80);
  expect(locs.length).toBeLessThanOrEqual(120);
  expect(locs.filter((url) => /\.(?:json|jsonld|txt)$/i.test(url))).toHaveLength(0);
  expect(locs.filter((url) => /\.md$/i.test(url))).toHaveLength(0);
  expect(projectLocs.length).toBeGreaterThanOrEqual(80);
  expect(projectLocs).toContain('https://zack-dev-cm.github.io/projects/fast-ocr-onnx-inference-server/');
  const projectResponse = await page.request.get('/docs/projects/fast-ocr-onnx-inference-server/');
  expect(projectResponse.status()).toBe(200);
  const projectHtml = await projectResponse.text();
  expect(projectHtml).toContain('<h1>Fast OCR ONNX Inference Server</h1>');
  expect(projectHtml).toContain('<link rel="canonical" href="https://zack-dev-cm.github.io/projects/fast-ocr-onnx-inference-server/"');
  expect(projectHtml).toContain('<link rel="alternate" type="text/markdown"');
  expect(projectHtml).toContain('<meta property="og:image" content="https://zack-dev-cm.github.io/docs/images/fast-ocr-onnx-inference-card.webp" />');
  expect(projectHtml).toContain('<meta name="twitter:image" content="https://zack-dev-cm.github.io/docs/images/fast-ocr-onnx-inference-card.webp" />');

  const poresResponse = await page.request.get('/docs/projects/pores-wrinkles-detection-service/');
  expect(poresResponse.status()).toBe(200);
  const poresHtml = await poresResponse.text();
  expect(poresHtml).toContain('<meta property="og:image" content="https://zack-dev-cm.github.io/docs/images/face-texture-analysis-service-card.webp" />');

  const wrinkleLabResponse = await page.request.get('/docs/projects/full-face-wrinkle-and-skin-texture-segmentation-lab/');
  expect(wrinkleLabResponse.status()).toBe(200);
  const wrinkleLabHtml = await wrinkleLabResponse.text();
  expect(wrinkleLabHtml).toContain('<meta property="og:image" content="https://zack-dev-cm.github.io/docs/images/full-face-wrinkle-segmentation-lab-card.webp" />');

  const smartDriveResponse = await page.request.get('/docs/projects/smart-drive-for-smart-city-predict-optimal-speed/');
  expect(smartDriveResponse.status()).toBe(200);
  const smartDriveHtml = await smartDriveResponse.text();
  expect(smartDriveHtml).toContain('<meta property="og:image" content="https://zack-dev-cm.github.io/docs/images/smart-drive.png" />');

  const discoveryResponse = await requestFirstOk(page, ['/docs/agent-discovery.json', '/agent-discovery.json']);
  const discovery = await discoveryResponse.json();
  expect(discovery.entity.name).toBe('Zakhar Pashkin');
  expect(discovery.entity.role).toBe('Senior ML Engineer');
  expect(discovery.featuredProjects.map((project: { id: number }) => project.id)).toEqual(featuredProjects);
  for (const project of discovery.featuredProjects) {
    expect(project.url).toMatch(/^https:\/\/zack-dev-cm\.github\.io\/projects\/[^/]+\/$/);
    expect(projectLocs).toContain(project.url);
  }
  expect(discovery.allProjects.length).toBeGreaterThanOrEqual(discovery.featuredProjects.length);
  expect(discovery).not.toHaveProperty('answerTargets');
  expect(discovery).not.toHaveProperty('serviceSignals');

  const schemaResponse = await requestFirstOk(page, ['/docs/schema.jsonld', '/schema.jsonld']);
  const schema = await schemaResponse.json();
  const graph = (Array.isArray(schema['@graph']) ? schema['@graph'] : []) as Array<Record<string, unknown>>;
  const schemaTypes = new Set(
    graph.flatMap((node) => {
      const type = node['@type'];
      if (Array.isArray(type)) return type.filter((item): item is string => typeof item === 'string');
      return typeof type === 'string' ? [type] : [];
    })
  );
  for (const requiredType of ['Person', 'WebSite', 'WebPage', 'ProfilePage', 'ItemList']) {
    expect(schemaTypes.has(requiredType), `schema.jsonld should include ${requiredType}`).toBe(true);
  }
  const person = graph.find((node) => node['@type'] === 'Person');
  expect(person?.name).toBe('Zakhar Pashkin');
  expect(person?.jobTitle).toBe('Senior ML Engineer');
  expect(person?.worksFor).toEqual({ '@type': 'Organization', name: 'Riverstart' });
  expect(schemaTypes.has('FAQPage')).toBe(false);
  expect(schemaTypes.has('Service')).toBe(false);

  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await gotoPortfolio(page);
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    await expect(page.locator('#intro').getByRole('link', { name: 'Selected work' })).toBeInViewport();
    await expect(page.locator('#intro').getByRole('link', { name: 'Download resume' })).toBeInViewport();
    await expect(page.getByRole('navigation', { name: 'Primary portfolio navigation' })).toHaveCount(1);
  }
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), {
      message: 'Expected SEO hero to avoid mobile horizontal overflow'
    })
    .toBeLessThanOrEqual(4);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('homepage renders core sections and project discovery controls', async ({ page }) => {
  test.setTimeout(180_000);
  await gotoPortfolio(page);

  await expect(page.getByRole('heading', { name: 'Systems, tools, and products' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('heading', { name: 'A career in applied ML' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Computer vision, document AI and delivery' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent work & releases' })).toBeVisible();
  await expect(page.locator('#featured .featured-card')).toHaveCount(8);
  await expect(page.locator('#featured .featured-card h3').first()).toHaveText('Dermaself · Skin analysis');
  await expect(page.locator('#featured .featured-card h3').nth(1)).toHaveText('Fast OCR · ONNX inference');
  await expect(page.locator('#experience')).toContainText('Riverstart');
  await expect(page.locator('#experience')).toContainText('Wombat Apps / Carb Manager');
  await expect(page.locator('#project-archive')).not.toHaveAttribute('open', '');
  await expect(page.getByLabel('Search projects')).toBeHidden();
  await openArchive(page);
  await expect(page.getByTestId('project-card')).toHaveCount(9);

  const resumeLink = page.getByRole('link', { name: /Download resume/i }).first();
  await expect(resumeLink).toBeVisible();
  await expect(resumeLink).toHaveAttribute('href', resumePath());
  const resumeResponse = await page.request.get(resumePath());
  expect(resumeResponse.status()).toBe(200);
  expect(resumeResponse.headers()['content-type']).toContain('application/pdf');
  const agentDiscoveryResponse = await page.request.get('/docs/agent-discovery.json');
  expect(agentDiscoveryResponse.status()).toBe(200);
  expect(agentDiscoveryResponse.headers()['content-type']).toMatch(/application\/json|text\/plain|octet-stream/);
  const agentDiscovery = await agentDiscoveryResponse.json();
  expect(agentDiscovery.entity.name).toBe('Zakhar Pashkin');
  expect(agentDiscovery.entity.role).toBe('Senior ML Engineer');
  expect(agentDiscovery.featuredProjects).toHaveLength(8);

  await expect(page.getByRole('link', { name: 'LinkedIn' }).first()).toHaveAttribute(
    'href',
    'https://de.linkedin.com/in/zakhar-pashkin-a524a6163'
  );
  const removedFreelanceMarketplaceHost = ['up', 'work', 'com'].join('.');
  await expect(page.locator(`a[href*="${removedFreelanceMarketplaceHost}"]`)).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'X', exact: true }).first()).toHaveAttribute(
    'href',
    'https://x.com/Zackdevcv'
  );

  const releaseDisclosure = page.locator('#release-data');
  await expect(releaseDisclosure).not.toHaveAttribute('open', '');
  await releaseDisclosure.locator(':scope > summary').click();
  const clawHubSection = page.locator('#clawhub');
  await expect(clawHubSection.getByRole('heading', { name: 'Downloads Tracker' })).toBeVisible();
  await expect(clawHubSection.getByText(clawHubDownloadText)).toBeVisible();
  await expect(clawHubSection.getByText(new RegExp(`downloads across ${clawHubSkillCount} public skills`, 'i'))).toBeVisible();

  const chromeStatsSection = page.locator('#chrome-stats');
  await expect(chromeStatsSection.getByRole('heading', { name: 'Extension Stats Tracker' })).toBeVisible();
  await expect(
    chromeStatsSection.locator('.metric-chip').filter({ hasText: 'reported users as of' }).locator('strong')
  ).toHaveText(CHROME_EXTENSION_STATS.totalUsers.toLocaleString('en-US'));
  await expect(chromeStatsSection.getByRole('heading', { name: CHROME_EXTENSION_STATS.extensions[0].name, exact: true })).toBeVisible();
  const remainingExtensions = chromeStatsSection.locator('.compact-disclosure--extensions');
  if (await remainingExtensions.count()) await remainingExtensions.locator(':scope > summary').click();
  for (const extension of CHROME_EXTENSION_STATS.extensions) {
    await expect(chromeStatsSection.getByRole('heading', { name: extension.name, exact: true })).toBeVisible();
  }
  await expect(chromeStatsSection.getByRole('link', { name: 'JSON snapshot' })).toHaveAttribute(
    'href',
    '/docs/chrome-extension-stats.json'
  );

  await expect(page.locator('#field-notes')).toHaveCount(0);
  await expect(page.locator('#trend-blog')).toHaveCount(0);
  await expect(page.locator('a[href="#field-notes"]')).toHaveCount(0);
  await expect(page.locator('a[href="#trend-blog"]')).toHaveCount(0);
  await expect(page.getByText('Trend-to-Skill Blog System')).toHaveCount(0);

  // Card presence: ensure at least one project card renders
  const cards = page.getByTestId('project-card');
  await expect(cards.first()).toBeVisible();

  const expectImageLoaded = async (locator: Locator, label: string, timeoutMs = 10000) => {
    await expect(locator).toBeVisible();
    await locator.scrollIntoViewIfNeeded();
    await expect.poll(
      async () =>
        locator.evaluate((img) => {
          const element = img as HTMLImageElement;
          return element.naturalWidth;
        }),
      { message: `Expected ${label} image to have natural width`, timeout: timeoutMs }
    ).toBeGreaterThan(0);
  };

  const contributedSection = page.locator('#contributed-to');
  await expect(contributedSection.getByRole('heading', { name: 'Open-source contributions' })).toBeVisible();
  const contributionButton = page.locator('#intro').getByRole('link', { name: 'Open-source contributions' });
  await contributionButton.click();
  await expect(page).toHaveURL(/#contributed-to$/);
  await expect(contributedSection.getByRole('heading', { name: 'Open-source contributions' })).toBeInViewport();
  await expect(contributedSection.locator('.contribution-project').first()).toContainText('Neuralink');
  await expect(contributedSection.locator('.contribution-project').first()).toContainText('6 merged PRs');
  await expect(contributedSection.getByRole('link', { name: 'Read the validation notes' })).toHaveCount(0);
  const featuredContributions = contributedSection.locator('.contribution-featured > li');
  await expect(featuredContributions).toHaveCount(4);
  await expect(featuredContributions.nth(1)).toContainText('Unidata');
  await expect(featuredContributions.nth(1).locator('a[href="https://github.com/Unidata/netcdf4-python/pull/1528"]')).toBeVisible();
  await expect(featuredContributions.nth(2)).toContainText('AgentMemory');
  await expect(featuredContributions.nth(2)).toContainText('5 merged PRs');
  await expect(featuredContributions.nth(3)).toContainText('Pixel encoding');
  const otherContributions = contributedSection.locator('.contribution-other');
  await expect(contributedSection.getByRole('heading', { name: 'Other contributions', exact: true })).toBeVisible();
  await expect(otherContributions.locator('.contribution-card__status')).toHaveCount(0);
  await expect(otherContributions).not.toContainText(/\d+ open PRs?|open proposals|\breverted\b/i);
  await expect(contributedSection.locator('a[href="https://github.com/neuralinkcorp/datarepo/pull/58"]')).toHaveCount(0);
  await contributedSection.locator('.contribution-more-merged > summary').click();
  await expect(contributedSection.getByRole('link', { name: 'Follow a sky pixel in 3D' })).toBeVisible();
  await expect(contributedSection.getByRole('link', { name: '#2380' })).toHaveAttribute('href', 'https://github.com/pydicom/pydicom/pull/2380');
  for (const project of OPEN_SOURCE_PROJECTS) {
    const row = contributedSection.locator('.contribution-project').filter({ has: page.getByRole('heading', { name: `${project.name} · ${project.project}`, exact: true }) });
    await expect(row).toContainText(project.benefit);
    await expectImageLoaded(row.locator('img'), `${project.name} logo`);
    for (const pr of project.pullRequests) {
      await expect(row.locator(`a[href="${pr.url}"]`)).toHaveAccessibleName(`${project.name} #${pr.number}: ${pr.title}`);
    }
  }
  const issueParticipation = contributedSection.locator('.contribution-participation').last();
  await expect(issueParticipation).not.toHaveAttribute('open', '');
  await issueParticipation.locator('summary').click();
  await expect(issueParticipation.locator('a')).toHaveCount(OPEN_SOURCE_CONTRIBUTIONS.filter(item => item.evidenceLabel.startsWith('Issue')).length);
  for (const project of OPEN_SOURCE_PROJECTS) {
    for (const pr of project.pullRequests) {
      await expect(issueParticipation.locator(`a[href="${pr.url}"]`)).toHaveCount(0);
    }
  }
  await expect(contributedSection.locator('a[href*="github.com/"]')).toHaveCount(OPEN_SOURCE_CONTRIBUTIONS.length + 1);
  await expect(contributedSection.getByRole('link', { name: 'Explore empty selections in 3D' })).toHaveAttribute('href', '/docs/contribution-lab/');
  await expect(contributedSection.getByRole('link', { name: 'Play the display lookup example' })).toHaveAttribute('href', '/docs/contribution-lab/pydicom.html');
  await expect(contributedSection.getByText(/Real GitHub organizations/i)).toHaveCount(0);
  for (const contribution of OPEN_SOURCE_CONTRIBUTIONS.filter((item) => item.evidenceLabel.startsWith('Issue'))) {
    const row = contributedSection.locator(`a[href="${contribution.sourceUrl}"]`);
    await expect(row).toBeVisible();
    await expect(row).toContainText(contribution.contribution);
    await expect(row.locator('.contribution-card__status')).toHaveText(contribution.evidenceLabel);
  }

  const projectImages = page.locator('#projects img');
  const projectCount = await projectImages.count();
  expect(projectCount).toBeGreaterThan(0);
  for (let i = 0; i < Math.min(3, projectCount); i += 1) {
    await expectImageLoaded(projectImages.nth(i), `project ${i + 1}`, 15000);
  }

  const latestSection = page.locator('#latest');
  expect(agentDiscovery.allProjects.some((project: { id: number }) => project.id === 11)).toBe(true);
  await expect(page.locator('#featured')).toContainText('Agnitra · Model profiling & optimization');
  await expect(page.locator('#featured')).not.toContainText('ClawHub Downloads Tracker');
  await expect(latestSection.locator('.latest-card')).toHaveCount(3);
  await latestSection.getByRole('button', { name: 'Browse all updates' }).click();
  await expect(latestSection.getByText('Session Rescue', { exact: false })).toBeVisible();
  await expect(latestSection.getByText('LocalArchive', { exact: false })).toBeVisible();
  await latestSection.getByRole('button', { name: 'Show fewer updates' }).click();
  await expect(latestSection.locator('.latest-card')).toHaveCount(3);

  const projectSearch = page.getByLabel('Search projects');
  await expect(projectSearch).toBeVisible();
  await expect(page.locator('input[type="search"]')).toHaveCount(2);
  await expect(page.locator('#projects input[type="search"]')).toHaveCount(0);
  await expect(page.getByTestId('project-card').first().getByText('Explore project')).toBeVisible();

  await projectSearch.fill('session rescue');
  const sessionRescueCard = page.getByRole('link', { name: /Open project: Session Rescue/i });
  await expect(sessionRescueCard).toBeVisible();
  await sessionRescueCard.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/session-rescue\/$/);
  await expect(page).not.toHaveURL(/\?project=/);
  await expect(page.getByRole('dialog').getByRole('link', { name: 'View on Chrome Web Store' })).toHaveAttribute(
    'href',
    'https://chromewebstore.google.com/detail/session-rescue/hoklaadapaobdbkeiacebnnciponcmnf'
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await projectSearch.fill('localarchive');
  await expect(page.getByRole('link', { name: /Open project: LocalArchive/i })).toBeVisible();

  await projectSearch.fill('sourcepack chrome extension wave');
  const sourcePackCard = page.getByRole('link', { name: /Open project: SourcePack Chrome Extension Wave/i });
  await expect(sourcePackCard).toBeVisible();
  await sourcePackCard.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/sourcepack-chrome-extension-wave\/$/);
  await expect(page).not.toHaveURL(/\?project=/);
  await expect(page.getByRole('dialog').getByText('Reported snapshot users')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await projectSearch.fill('fast ocr');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as Window & { __copiedText?: string }).__copiedText = text;
        }
      }
    });
  });
  const fastOcrCard = page.getByRole('link', { name: /Open project: Fast OCR ONNX Inference Server/i });
  await expect(fastOcrCard).toBeVisible();
  await fastOcrCard.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/fast-ocr-onnx-inference-server\/$/);
  await expect(page).not.toHaveURL(/\?project=/);
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Workflow', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog').getByTestId('mermaid-visual')).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Mermaid source')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Copy project link' }).click();
  const copiedProjectUrl = await page.evaluate(() => (window as Window & { __copiedText?: string }).__copiedText || '');
  const copiedProjectPath = new URL(copiedProjectUrl).pathname;
  expect(copiedProjectPath).toBe('/projects/fast-ocr-onnx-inference-server/');
  expect(copiedProjectUrl).not.toContain('?project=');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await projectSearch.fill('architectural drawing catalog reception');
  const architectureCard = page.getByRole('link', { name: /Open project: Architectural Drawing and Interior Catalog Matching/i });
  await expect(architectureCard).toBeVisible();
  await architectureCard.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/architectural-drawing-and-interior-catalog-matching\/$/);
  await expect(page).not.toHaveURL(/\?project=/);
  await page.getByRole('button', { name: 'Next image' }).click();
  await expect(page.getByRole('dialog').locator('video.modal-media__asset')).toHaveAttribute(
    'src',
    /architectural-catalog\/media\/catalog-film\.mp4/
  );
  await expect(page.getByRole('dialog').locator('img[src*="interior-marble"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await projectSearch.fill('file provider repair');
  const driveRepairCard = page.getByRole('link', { name: /Open project: Google Drive File Provider Repair Toolkit/i });
  await expect(driveRepairCard).toBeVisible();
  await driveRepairCard.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/google-drive-file-provider-repair-toolkit\/$/);
  await expect(page).not.toHaveURL(/\?project=/);
  await expect(page.getByRole('dialog').getByText('Destructive data actions')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await projectSearch.fill('');

  const userFacingFilter = page.getByRole('button', { name: /User-facing/i });
  await userFacingFilter.click();
  await expect(userFacingFilter).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('link', { name: /Open project: Dalshe – Circular Clothing Pickup Mini App/i })
  ).toHaveCount(0);

  await projectSearch.fill('probes');
  const probesCard = page.getByRole('link', { name: /Open project: Probes/i });
  await expect(probesCard).toBeVisible();
  await probesCard.click();

  const modal = page.getByRole('dialog');
  await expect(modal).toBeVisible();
  await expect(modal.getByRole('link', { name: 'View on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/zack-dev-cm/probes-oss'
  );
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();

  // Capture a viewport screenshot for visual sanity without forcing the whole media-heavy page to render.
  await page.locator('#chrome-stats').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/home.png', fullPage: false });
});

test('docs route bootstraps without duplicate manifest probe', async ({ page }) => {
  const duplicateManifestFailures: string[] = [];

  page.on('response', (response) => {
    if (response.status() >= 400 && response.url().includes('/docs/docs/manifest.json')) {
      duplicateManifestFailures.push(`${response.status()} ${response.url()}`);
    }
  });

  await page.goto('/docs/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Systems, tools, and products' })).toBeVisible({ timeout: 15000 });
  expect(duplicateManifestFailures).toEqual([]);
});

test('attention research and vehicle diagnostics open from search and recent work', async ({ page }) => {
  await gotoPortfolio(page);
  await page.locator('#latest').getByRole('button', { name: 'Browse all updates' }).click();
  await openArchive(page);
  for (const [query, title, focus, introduction, release] of [
    ['microexpressions', 'WatchLens', 'visual and audio cues', 'Reviewing possible microexpressions', 'WatchLens 0.7 on Android and Mac'],
    ['exhaust sound', 'IdleLens', 'OBD-II', 'Listening to the engine and exhaust', 'IdleLens 1.17 on Android and Mac'],
  ]) {
    const route = `/projects/${title.toLowerCase()}/`;
    const update = page.locator('#latest').getByRole('link', { name: `Explore ${title}` });
    await expect(update).toHaveAttribute('href', `https://zack-dev-cm.github.io${route}`);
    await page.getByRole('searchbox', { name: 'Search projects', exact: true }).fill(query);
    const card = page.getByRole('link', { name: `Open project: ${title}`, exact: true });
    await expect(card).toContainText(focus);
    if (title === 'WatchLens') await expect(card).toContainText('attention and microexpressions');
    expect(new URL((await card.getAttribute('href'))!).pathname).toBe(route);
    await card.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: title, exact: true })).toBeVisible();
    const sections = await dialog.locator('.case-study-section h3').allTextContents();
    const expected = title === 'WatchLens' ? [introduction, 'How sound guides visual attention', release] : [introduction, release];
    expect(sections.slice(0, expected.length)).toEqual(expected);
    if (title === 'WatchLens') {
      await expect(dialog).toContainText('brief brow lift');
      await expect(dialog).toContainText('with and without the tone');
      await expect(dialog).toContainText('change in pitch');
      await expect(dialog).toContainText('ratings of surprise');
    }
    await expect(dialog.locator('a[href*="github.com/"], a[href*=".apk"], a[href*="drive.google.com/"]')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Close project details' }).click();
    await expect(dialog).toBeHidden();
  }
});

test('hero search reveals relevant work and recovers from empty results', async ({ page }) => {
  await gotoPortfolio(page);
  const heroSearch = page.getByRole('searchbox', { name: 'Search portfolio work' });
  const archive = page.locator('#project-archive');
  const explorer = page.locator('#projects');
  const archiveSearch = page.getByRole('searchbox', { name: 'Search projects', exact: true });

  await expect(archive).not.toHaveAttribute('open', '');
  await heroSearch.fill('  agnitra  ');
  await expect(archive).not.toHaveAttribute('open', '');
  await heroSearch.press('Enter');
  await expect(archive).toHaveAttribute('open', '');
  await expect(archiveSearch).toHaveValue('agnitra');
  await expect(explorer.getByTestId('project-card').first()).toContainText('Agnitra');
  await expect(explorer.getByTestId('project-card')).toHaveCount(1);
  await expect(explorer.getByRole('status')).toBeFocused();
  await expect(explorer.getByRole('status')).not.toContainText('Showing 0');

  await explorer.getByRole('button', { name: 'Metrics only', exact: true }).click();
  await heroSearch.fill('zzzzq qqqqx');
  await page.getByRole('button', { name: 'Search work', exact: true }).click();
  await expect(explorer.getByRole('button', { name: 'Metrics only', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(explorer.locator('.empty-state')).toContainText('No projects found for “zzzzq qqqqx”.');
  await expect(explorer.getByTestId('project-card')).toHaveCount(0);
  await explorer.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(archiveSearch).toHaveValue('');
  await expect(heroSearch).toHaveValue('');
  await expect(archiveSearch).toBeFocused();
  await expect(explorer.locator('.empty-state')).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await heroSearch.fill('ocr onnx inference api');
  await heroSearch.press('Enter');
  await expect(explorer.getByTestId('project-card').first()).toContainText('Fast OCR ONNX Inference Server');
  await explorer.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(heroSearch).toHaveValue('');
  await expect(archiveSearch).toBeFocused();

  await heroSearch.fill('   ');
  await heroSearch.press('Enter');
  await expect(archiveSearch).toHaveValue('');
  await expect(explorer.locator('.empty-state')).toHaveCount(0);
  await expect(explorer.getByRole('status')).toBeFocused();
});

test('specific project names and technologies exclude unrelated archive work', async ({ page }) => {
  await gotoPortfolio(page);
  const search = page.getByRole('searchbox', { name: 'Search portfolio work' });
  const projects = page.locator('#projects');
  const cards = projects.getByTestId('project-card');

  for (const query of ['Agnitra', 'agnitra ai', 'agnitra labs']) {
    await search.fill(query);
    await search.press('Enter');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('Agnitra - ML Profiling & Optimization');
  }

  await search.fill('ONNX');
  await search.press('Enter');
  await expect(projects.getByRole('link', { name: /Open project: Fast OCR ONNX Inference Server/ })).toBeVisible();
  await expect(projects.getByRole('link', { name: /Open project: Dermaself/ })).toBeVisible();
  await expect.poll(() => cards.count()).toBeGreaterThan(1);
  for (const card of await cards.all()) {
    await card.click();
    await expect(page.getByRole('dialog')).toContainText(/ONNX/i);
    await page.keyboard.press('Escape');
  }
  await expect(cards.filter({ hasText: /Calorio|LigninQC|clothing marketplace|link generator/i })).toHaveCount(0);

  await search.fill('kalorio');
  await search.press('Enter');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Calorio - AI Nutrition Service');
});

test('a spaced project name accepts a qualifier and works with filtering and clearing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoPortfolio(page);
  const heroSearch = page.getByRole('searchbox', { name: 'Search portfolio work' });
  const archiveSearch = page.getByRole('searchbox', { name: 'Search projects', exact: true });
  const projects = page.locator('#projects');
  const cards = projects.getByTestId('project-card');
  await heroSearch.fill('Auto Toloka Python');
  await heroSearch.press('Enter');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute('data-project-id', '12');
  await expect(projects.getByRole('status')).toBeFocused();

  await projects.getByRole('button', { name: /^Mobile ready/ }).click();
  await expect(cards).toHaveCount(0);
  await expect(archiveSearch).toHaveValue('Auto Toloka Python');
  await projects.getByRole('button', { name: /^All projects/ }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute('data-project-id', '12');

  await projects.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(archiveSearch).toHaveValue('');
  await expect(heroSearch).toHaveValue('');
  await expect(archiveSearch).toBeFocused();
  await expect(projects.locator('.empty-state')).toHaveCount(0);
  await expect.poll(() => cards.count()).toBeGreaterThan(1);
});

test('category counts describe the current research query and metrics selection', async ({ page }) => {
  await gotoPortfolio(page);
  const heroSearch = page.getByRole('searchbox', { name: 'Search portfolio work' });
  const archiveSearch = page.getByRole('searchbox', { name: 'Search projects', exact: true });
  const projects = page.locator('#projects');
  const cards = projects.getByTestId('project-card');
  const allProjects = projects.getByRole('button', { name: /^All projects/ });
  await heroSearch.fill('research');
  await heroSearch.press('Enter');
  await expect.poll(() => cards.count()).toBeGreaterThan(1);
  const totalMatches = await cards.count();
  await expect(allProjects.locator('.pill-button__count')).toHaveText(String(totalMatches));

  for (const category of ['Computer vision', 'Open source', 'Telegram']) {
    const filter = projects.getByRole('button', { name: new RegExp(`^${category}`) });
    const categoryMatches = Number(await filter.locator('.pill-button__count').textContent());
    expect(categoryMatches).toBeLessThanOrEqual(totalMatches);
    await filter.click();
    await expect(cards).toHaveCount(categoryMatches);
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
    await expect(archiveSearch).toHaveValue('research');
    await expect(allProjects.locator('.pill-button__count')).toHaveText(String(totalMatches));
  }

  await allProjects.click();
  const metrics = projects.getByRole('button', { name: 'Metrics only', exact: true });
  await metrics.click();
  await expect(metrics).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => Number(await allProjects.locator('.pill-button__count').textContent()))
    .toBe(await cards.count());
  await expect(archiveSearch).toHaveValue('research');
  await metrics.click();
  await expect(allProjects.locator('.pill-button__count')).toHaveText(String(totalMatches));
  await expect(cards).toHaveCount(totalMatches);
});

test('filter-caused empty results recover the query and order without clearing the search', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoPortfolio(page);
  const heroSearch = page.getByRole('searchbox', { name: 'Search portfolio work' });
  const archiveSearch = page.getByRole('searchbox', { name: 'Search projects', exact: true });
  const projects = page.locator('#projects');
  const cards = projects.getByTestId('project-card');
  const alphabetical = projects.getByRole('button', { name: 'A-Z', exact: true });
  const telegram = projects.getByRole('button', { name: /^Telegram/ });
  const metrics = projects.getByRole('button', { name: 'Metrics only', exact: true });
  await heroSearch.fill('CAD');
  await heroSearch.press('Enter');
  await expect.poll(() => cards.count()).toBeGreaterThan(0);
  await alphabetical.click();
  const matchingIds = await cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-project-id')));
  await expect(telegram.locator('.pill-button__count')).toHaveText('0');

  await telegram.click();
  await expect(cards).toHaveCount(0);
  await expect(projects.locator('.empty-state')).toContainText('No matches for “CAD” with Telegram.');
  await expect(projects.locator('.empty-state')).not.toContainText('No projects found');
  await metrics.click();
  await archiveSearch.press('Enter');
  await expect(telegram).toHaveAttribute('aria-pressed', 'true');
  await expect(metrics).toHaveAttribute('aria-pressed', 'true');
  await expect(projects.locator('.empty-state')).toContainText('Telegram + Metrics only');

  const recovery = projects.getByRole('button', {
    name: `Show ${matchingIds.length} ${matchingIds.length === 1 ? 'result' : 'results'} in all projects`, exact: true,
  });
  await recovery.focus();
  await recovery.press('Enter');
  await expect.poll(() => cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-project-id'))))
    .toEqual(matchingIds);
  await expect(archiveSearch).toHaveValue('CAD');
  await expect(heroSearch).toHaveValue('CAD');
  await expect(alphabetical).toHaveAttribute('aria-pressed', 'true');
  await expect(projects.getByRole('button', { name: /^All projects/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(metrics).toHaveAttribute('aria-pressed', 'false');
  await expect(projects.getByRole('status')).toBeFocused();
  await expect(projects.locator('.empty-state')).toHaveCount(0);
});

test('active search sorting changes the displayed order while preserving the query', async ({ page }) => {
  await gotoPortfolio(page);
  const heroSearch = page.getByRole('searchbox', { name: 'Search portfolio work' });
  const archiveSearch = page.getByRole('searchbox', { name: 'Search projects', exact: true });
  const projects = page.locator('#projects');
  const cards = projects.getByTestId('project-card');
  await heroSearch.fill('ONNX');
  await heroSearch.press('Enter');
  await expect(cards.locator('h3').first()).toContainText('Fast OCR');
  const originalTitles = await cards.locator('h3').allTextContents();
  expect(originalTitles.length).toBeGreaterThan(1);

  await projects.getByRole('button', { name: 'A-Z', exact: true }).click();
  await expect(projects.getByRole('button', { name: 'A-Z', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => cards.locator('h3').allTextContents())
    .toEqual([...originalTitles].sort((a, b) => a.localeCompare(b)));
  await expect(archiveSearch).toHaveValue('ONNX');
  await expect(heroSearch).toHaveValue('ONNX');

  await projects.getByRole('button', { name: 'Recent', exact: true }).click();
  await expect(projects.getByRole('button', { name: 'Recent', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // These actual records have distinct dates: ClearML (June), Fast OCR (May 14),
  // Dermaself (May 5). Extra future results may appear without breaking this check.
  await expect.poll(async () => {
    const projectIds = await cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-project-id')));
    const positions = ['80', '70', '63'].map((id) => projectIds.indexOf(id));
    return positions.every((index) => index >= 0) && positions[0] < positions[1] && positions[1] < positions[2];
  }).toBe(true);
  expect([...(await cards.locator('h3').allTextContents())].sort()).toEqual([...originalTitles].sort());
  await expect(archiveSearch).toHaveValue('ONNX');

  await projects.getByRole('button', { name: 'Relevant', exact: true }).click();
  await expect.poll(() => cards.locator('h3').allTextContents()).toEqual(originalTitles);

  await projects.getByRole('button', { name: /^Mobile ready/ }).click();
  await expect(projects.locator('[data-project-id="63"]')).toBeVisible();
  await expect(projects.locator('[data-project-id="70"]')).toHaveCount(0);
  await expect(archiveSearch).toHaveValue('ONNX');

  await projects.getByRole('button', { name: 'A-Z', exact: true }).click();
  const filteredIds = await cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-project-id')));
  await archiveSearch.press('Enter');
  await expect(projects.getByRole('button', { name: /^Mobile ready/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(projects.getByRole('button', { name: 'A-Z', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(archiveSearch).toHaveValue('ONNX');
  await expect(heroSearch).toHaveValue('ONNX');
  await expect.poll(() => cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-project-id'))))
    .toEqual(filteredIds);
  await expect(projects.getByRole('status')).toBeFocused();

  await projects.getByRole('button', { name: /^All projects/ }).click();
  await expect(projects.locator('[data-project-id="70"]')).toBeVisible();
});

test('engineering search supports keyboard handoff, private-work context and clearing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoPortfolio(page);
  const heroSearch = page.getByRole('searchbox', { name: 'Search portfolio work' });
  const archiveSearch = page.getByRole('searchbox', { name: 'Search projects', exact: true });
  const projects = page.locator('#projects');
  const cad = projects.locator('[data-project-id="102"]');
  await heroSearch.fill('3D');
  await heroSearch.press('Enter');
  await expect(cad).toBeVisible();
  await expect(projects.getByRole('status')).toBeFocused();

  await heroSearch.fill('Engineering Drawing & CAD Analysis');
  await heroSearch.press('Enter');
  await expect(cad).toBeVisible();
  await expect(projects.getByRole('status')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cad).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText(/private company R&D/i);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(cad).toBeFocused();

  await projects.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(archiveSearch).toHaveValue('');
  await expect(heroSearch).toHaveValue('');
  await expect(archiveSearch).toBeFocused();
  await expect(projects.locator('.empty-state')).toHaveCount(0);
});

test('smart search bubbles and semantic queries surface relevant projects', async ({ page }) => {
  test.setTimeout(180_000);
  await gotoPortfolio(page);
  await openArchive(page);

  const smartSearch = page.locator('#smart-search');
  const explorer = page.locator('#projects');
  const explorerSearch = page.getByLabel('Search projects');
  const firstProjectCard = page.getByTestId('project-card').first();
  const searchInput = smartSearch.locator('#portfolio-smart-search');
  const topicPanel = smartSearch.locator('.quick-topic-panel');

  await expect(page.locator('input[type="search"]')).toHaveCount(2);
  await expect(explorer.locator('input[type="search"]')).toHaveCount(0);
  await expect(topicPanel).toHaveClass(/is-visible/);
  await expect(topicPanel.getByRole('button')).toHaveCount(8);

  await searchInput.fill('zzzzq qqqqx');
  await expect(topicPanel).not.toHaveClass(/is-visible/);
  await searchInput.fill('');
  await searchInput.focus();
  await expect(topicPanel).toHaveClass(/is-visible/);

  const expectFirstProject = async (title: string | RegExp) => {
    await expect(explorer.locator('.empty-state')).toHaveCount(0);
    await expect(firstProjectCard).toBeVisible({ timeout: 15000 });
    await expect(firstProjectCard).toContainText(title, { timeout: 15000 });
  };

  const quickTopics = [
    {
      label: 'OCR serving',
      query: 'OCR inference',
      expected: 'Fast OCR ONNX Inference Server',
    },
    {
      label: 'Mobile vision',
      query: 'mobile computer vision',
      expected: 'Dermaself Flutter Skin Analysis App',
    },
    {
      label: 'Segmentation systems',
      query: 'image segmentation',
      expected: 'Full-Face Wrinkle and Skin Texture Segmentation Lab',
    },
    {
      label: 'Video retrieval',
      query: 'multimodal video search',
      expected: 'Multimodal Video Search Platform',
    },
    {
      label: 'ML/MLOps delivery',
      query: 'MLOps',
      expected: 'ClearML Experiment Tracking for Dermaself',
    },
    {
      label: 'LLM inference',
      query: 'LLM inference',
      expected: /Agnitra/i,
    },
    {
      label: 'VLM/LLM workflows',
      query: 'agent workflows',
      expected: 'CollectionsAI ChatGPT App',
    },
    {
      label: 'Architecture CV',
      query: 'architectural drawing catalog matching',
      expected: 'Architectural Drawing and Interior Catalog Matching',
    },
  ];

  for (const topic of quickTopics) {
    await smartSearch.scrollIntoViewIfNeeded();
    await searchInput.fill('');
    await searchInput.focus();
    await expect(topicPanel).toHaveClass(/is-visible/);
    await smartSearch.getByRole('button', { name: topic.label, exact: true }).click();
    await expect(explorerSearch).toHaveValue(topic.query);
    await expect(topicPanel).not.toHaveClass(/is-visible/);
    await expectFirstProject(topic.expected);
    if (topic.label === 'Mobile vision') {
      const cards = explorer.getByTestId('project-card');
      const topicIds = await cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-project-id')));
      expect(topicIds).toEqual(expect.arrayContaining(['10', '63']));
      await explorerSearch.press('Enter');
      await expect(explorerSearch).toHaveValue(topic.query);
      await expect(explorer.getByRole('button', { name: /^Computer vision/ })).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-project-id'))))
        .toEqual(topicIds);
      await expect(explorer.getByRole('status')).toBeFocused();
    }
    const suggestedIds = await explorer.getByTestId('project-card').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-project-id')).sort());
    // Retype the suggestion with its category intact, which clears curated
    // ordering. Suggestions may reorder evidence, but cannot add unrelated work.
    await explorerSearch.fill('');
    await explorerSearch.fill(topic.query);
    await expect.poll(() => explorer.getByTestId('project-card').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-project-id')).sort())).toEqual(suggestedIds);
  }

  const filteredTopics = [
    {
      trigger: 'jaw',
      label: 'Jaw classifier',
      query: 'jaw face type classifier',
      expected: 'Jaw and Face-Type Classifier for Aesthetic Review',
    },
    {
      trigger: 'inquest',
      label: 'InQuest RAG',
      query: 'inquest rag project binder',
      expected: 'InQuest Project Binder RAG QA',
    },
    {
      trigger: 'comfy',
      label: 'ComfyUI lab',
      query: 'comfyui colab custom model',
      expected: 'ComfyUI and Colab Generative Prototype Lab',
    },
    {
      trigger: 'mcp',
      label: 'MCP apps',
      query: 'mcp chatgpt conservation app',
      expected: 'CollectionsAI ChatGPT App',
    },
    {
      trigger: 'calorio',
      label: 'Calorio',
      query: 'calorio nutrition telegram bot',
      expected: /Calorio/i,
    },
  ];

  for (const topic of filteredTopics) {
    await smartSearch.scrollIntoViewIfNeeded();
    await searchInput.fill(topic.trigger);
    await expect(topicPanel).toHaveClass(/is-visible/);
    await smartSearch.getByRole('button', { name: topic.label, exact: true }).click();
    await expect(explorerSearch).toHaveValue(topic.query);
    await expect(topicPanel).not.toHaveClass(/is-visible/);
    await expectFirstProject(topic.expected);
  }

  const customQueries = [
    {
      query: 'plastic surgery jaw classifier',
      expected: 'Jaw and Face-Type Classifier for Aesthetic Review',
    },
    {
      query: 'whole building catalog room matching',
      expected: 'Architectural Drawing and Interior Catalog Matching',
    },
    {
      query: 'custom model comfy workflow',
      expected: 'ComfyUI and Colab Generative Prototype Lab',
    },
    {
      query: 'project binder vector storage',
      expected: 'InQuest Project Binder RAG QA',
    },
    {
      query: 'video transcript embeddings search',
      expected: 'Multimodal Video Search Platform',
    },
    {
      query: 'chrome built in ai summaries',
      expected: 'LocalLens Private AI Summaries',
    },
    {
      query: 'calorio tg users nutrition telegram bot',
      expected: /Calorio/i,
    },
  ];

  // These independent queries cover the full catalogue, after topic-specific filters.
  await explorer.getByRole('button', { name: /^All projects/ }).click();
  for (const item of customQueries) {
    await smartSearch.scrollIntoViewIfNeeded();
    await smartSearch.locator('#portfolio-smart-search').fill(item.query);
    await smartSearch.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(explorerSearch).toHaveValue(item.query);
    await expectFirstProject(item.expected);
  }
});

test('metric tracker sections stay compact and disclose full source rows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await gotoPortfolio(page);

  await page.locator('#release-data > summary').click();
  const clawHubBoard = page.getByTestId('clawhub-board');
  await clawHubBoard.scrollIntoViewIfNeeded();
  await expect(clawHubBoard.getByRole('heading', { name: 'Top skill listings by downloads' })).toBeVisible();
  await expect(clawHubBoard.locator('.compact-rank-list').first().locator('.compact-rank-row')).toHaveCount(12);

  const disclosure = clawHubBoard.locator('.compact-disclosure');
  expect(await disclosure.evaluate((element) => (element as HTMLDetailsElement).open)).toBe(false);

  const cwsBoard = page.getByTestId('cws-board');
  await cwsBoard.scrollIntoViewIfNeeded();
  await expect(cwsBoard.getByRole('heading', { name: 'Chrome Web Store publisher detail' })).toBeVisible();
  await expect(cwsBoard.locator('.extension-stat-list').first().locator('.extension-stat-card')).toHaveCount(
    Math.min(3, CHROME_EXTENSION_STATS.extensions.length)
  );
  await expect(cwsBoard.locator('.extension-stat-card')).toHaveCount(CHROME_EXTENSION_STATS.extensions.length);

  const desktopMetrics = await page.evaluate(() => {
    const readSection = (id: string) => {
      const section = document.getElementById(id);
      if (!section) throw new Error(`Missing section ${id}`);
      const rect = section.getBoundingClientRect();
      return {
        height: rect.height,
        overflow: section.scrollWidth - section.clientWidth,
      };
    };
    return {
      clawhub: readSection('clawhub'),
      chromeStats: readSection('chrome-stats'),
    };
  });

  expect(desktopMetrics.clawhub.height).toBeLessThan(2100);
  expect(desktopMetrics.chromeStats.height).toBeLessThan(2100);
  expect(desktopMetrics.clawhub.overflow).toBeLessThanOrEqual(4);
  expect(desktopMetrics.chromeStats.overflow).toBeLessThanOrEqual(4);

  await clawHubBoard.scrollIntoViewIfNeeded();
  await disclosure.locator('summary').click();
  await expect(disclosure.locator('.compact-rank-row')).toHaveCount(Math.max(0, CLAWHUB_DOWNLOAD_STATS.length - 12));

  await page.setViewportSize({ width: 390, height: 1000 });
  await gotoPortfolio(page);
  await page.locator('#release-data > summary').click();
  await page.locator('#chrome-stats').scrollIntoViewIfNeeded();
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), {
      message: 'Expected compact metric tracker sections to avoid mobile horizontal overflow',
    })
    .toBeLessThanOrEqual(4);
});

test('featured cards stay inside their own bounds on desktop breakpoints', async ({ page }) => {
  test.setTimeout(120_000);
  const viewports = [
    { width: 1100, height: 900 },
    { width: 1200, height: 900 },
    { width: 1280, height: 900 },
    { width: 1440, height: 900 },
    { width: 1600, height: 900 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await gotoPortfolio(page);
    await expect(page.locator('.featured-card')).toHaveCount(8);
    await page.locator('#featured').scrollIntoViewIfNeeded();

    await expect
      .poll(async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), {
        message: `Expected no horizontal overflow at ${viewport.width}px`,
      })
      .toBeLessThanOrEqual(4);

    const issues = await page.locator('.featured-card').evaluateAll((cards) => {
      const tolerance = 1;
      const rects = cards.map((card, index) => {
        const cardRect = card.getBoundingClientRect();
        const rect = {
          left: cardRect.left,
          right: cardRect.right,
          top: cardRect.top,
          bottom: cardRect.bottom,
        };
        const childOverflow = Array.from(card.children).some((child) => {
          const childRect = child.getBoundingClientRect();
          return (
            childRect.left < rect.left - tolerance ||
            childRect.right > rect.right + tolerance ||
            childRect.top < rect.top - tolerance ||
            childRect.bottom > rect.bottom + tolerance
          );
        });
        return { index, rect, childOverflow };
      });

      const failures: string[] = [];
      for (const item of rects) {
        if (item.childOverflow) {
          failures.push(`card ${item.index} child escapes card bounds`);
        }
      }

      for (let i = 0; i < rects.length; i += 1) {
        for (let j = i + 1; j < rects.length; j += 1) {
          const a = rects[i].rect;
          const b = rects[j].rect;
          const overlapsX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
          const overlapsY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          if (overlapsX > tolerance && overlapsY > tolerance) {
            failures.push(`card ${i} overlaps card ${j}`);
          }
        }
      }
      return failures;
    });

    expect(issues, `Featured card layout issues at ${viewport.width}px`).toEqual([]);

    const objectFits = await page.locator('.featured-card__asset').evaluateAll((assets) =>
      assets.map((asset) => window.getComputedStyle(asset).objectFit)
    );
    expect(objectFits.every((value) => value === 'contain')).toBe(true);
  }
});

test('feed-only archive projects have real canonical pages and discovery entries', async ({ page }) => {
  await gotoPortfolio(page);
  await openArchive(page);
  await page.getByRole('button', { name: /Show all \d+ projects/ }).click();
  const slugs = ['unitree-g1-colab-ik', 'interactive-doc-mapper', 'open-feed-recsys-lab'];
  const sitemap = await (await page.request.get('/docs/sitemap.xml')).text();
  for (const slug of slugs) {
    const canonical = `https://zack-dev-cm.github.io/projects/${slug}/`;
    await expect(page.locator(`#projects a[href$="/projects/${slug}/"]`)).toHaveCount(1);
    const response = await page.request.get(`/projects/${slug}/`);
    expect(response.status(), slug).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<link rel="canonical" href="${canonical}"`);
    expect(html).toContain('class="case-header"');
    expect(sitemap).toContain(canonical);
  }
});

test('project cards expose canonical links and support opening a new tab', async ({ page, context }) => {
  await gotoPortfolio(page);
  const caseLinks = page.locator('#featured').getByRole('link', { name: 'Case study', exact: true });
  await expect(caseLinks).toHaveCount(8);
  for (const link of await caseLinks.all()) {
    await expect(link).toHaveAttribute('href', /\/projects\/[^/]+\/$/);
  }
  await expect(page.getByTestId('project-card').first()).toHaveAttribute('href', /\/projects\/[^/]+\/$/);
  const targetUrl = await caseLinks.first().getAttribute('href');
  const [newTab] = await Promise.all([
    context.waitForEvent('page'),
    caseLinks.first().click({ modifiers: ['ControlOrMeta'] }),
  ]);
  await expect(newTab).toHaveURL(targetUrl!);
  await expect(page.getByRole('dialog')).toBeHidden();
  await newTab.close();
});

test('project dialog contains keyboard focus and restores its opener', async ({ page }) => {
  await gotoPortfolio(page);
  await openArchive(page);
  await page.getByLabel('Search projects').fill('localarchive');
  const opener = page.getByRole('link', { name: /Open project: LocalArchive/i });
  await opener.focus();
  await page.keyboard.press('Enter');
  const modal = page.getByRole('dialog');
  const close = modal.getByRole('button', { name: 'Close project details' });
  await expect(close).toBeFocused();
  await expect(page.locator('.site-layout')).toHaveAttribute('inert', '');
  await page.keyboard.press('Shift+Tab');
  await expect(modal.getByRole('link').last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(page.locator('.site-layout')).not.toHaveAttribute('inert', '');
  await expect(opener).toBeFocused();
});

test('Web Audio bookmarks stay separate from the device console', async ({ page }) => {
  const legacy = 'olfactory-ultrasound-coach-web-telegram-mini-app';
  const audio = 'olfactory-web-audio';
  const device = 'zack-dev-cm-olfactory-web';
  // The project is durable, but its update can age out of the rolling feed.
  await page.route('**/portfolio-updates.json', async (route) => {
    const response = await route.fetch();
    const feed = await response.json();
    const item = feed.projects.find((project: { id: number }) => project.id === 1110077218);
    expect(item).toBeTruthy();
    await route.fulfill({ response, json: { ...feed, latestUpdates: [item] } });
  });
  for (const [bookmark, slug, title, detail] of [
    [legacy, audio, 'Olfactory Web Audio', 'six pulses'],
    [audio, audio, 'Olfactory Web Audio', 'six pulses'],
    [device, device, 'Olfactory Web', 'Codex Device'],
  ]) {
    await page.goto(`/?latest=${bookmark}`, { waitUntil: 'domcontentloaded' });
    // Wait for the distinct synced device record before checking a curated card.
    await page.getByRole('button', { name: 'Browse all updates' }).click();
    await expect(page.locator(`[data-latest-slug="${device}"] .latest-card__title`)).toHaveText('Olfactory Web');
    await expect(page.locator(`[data-latest-slug="${audio}"]`)).toHaveCount(1);
    const active = page.locator('.latest-card.is-active');
    await expect(active).toHaveAttribute('data-latest-slug', slug);
    await expect(active.locator('.latest-card__title')).toHaveText(title);
    await expect(active.locator('.latest-card__detail')).toBeVisible();
    await expect(active.locator('.latest-card__detail')).toContainText(detail);
  }
  await page.goto(`/?project=${legacy}`, { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/projects\/olfactory-web-audio\/$/);
  const modal = page.getByRole('dialog');
  await expect(modal.getByRole('heading', { name: 'Olfactory Web Audio', exact: true })).toBeVisible();
  await expect(modal.locator('a[href="https://github.com/zack-dev-cm/olfactory-web"]').first()).toBeVisible();
  await page.goto('/?project=zack-dev-cm-olfactory-web', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/projects\/olfactory-web\/$/);
  await expect(modal.getByRole('heading', { name: 'Olfactory Web', exact: true })).toBeVisible();
});

test('project deep links open and close cleanly', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?project=session-rescue', { waitUntil: 'domcontentloaded' });

  const modal = page.getByRole('dialog');
  await expect(modal).toBeVisible({ timeout: 15000 });
  await expect(modal.getByRole('heading', { name: 'Session Rescue' })).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/session-rescue\/$/);

  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(page).not.toHaveURL(/project=session-rescue/);
});

test('daily ML paper reviews page renders English feed with source ledgers', async ({ page }) => {
  test.setTimeout(90_000);
  await gotoStandalone(page, 'papers');

  await expect(page).toHaveTitle(/ML Papers, Read for Builders/);
  await expect(page.getByRole('heading', { name: /ML Papers, Read for Builders/i })).toBeVisible();
  await expect(page.getByText(/Use papers as candidates, not proof of production readiness/i)).toBeVisible();

  const feedResponse = await page.request.get('/docs/paper-reviews.json');
  expect(feedResponse.status()).toBe(200);
  expect(feedResponse.headers()['content-type']).toMatch(/application\/json|text\/plain|octet-stream/);
  const feed = await feedResponse.json();
  const forbiddenSourceName = ['Gon', 'zo'].join('');
  const forbiddenSourceUrl = ['t.me/', 'gon', 'zo'].join('');
  expect(feed.language).toBe('en');
  expect(feed.reviews.length).toBeGreaterThanOrEqual(1);
  expect(JSON.stringify(feed)).not.toMatch(new RegExp(`\\bN\\/A\\b|AQ\\.Ab8RN6I55tmuy2eY0kXBTk2xsR47rdSufEw5xW1iF-zJGNSSSQ|${forbiddenSourceName}|${forbiddenSourceUrl}`, 'i'));

  const latest = feed.reviews[0];
  expect(latest.readingScope).toBe('abstract');
  expect(latest.proposedTestsRun).toBe(false);
  await expect(page.getByText('Automated abstract triage · suggested checks are unrun', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Suggested test · unrun', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: latest.title })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('link', { name: 'Primary paper' })).toHaveAttribute('href', latest.paperUrl);
  await expect(page.getByRole('link', { name: 'PDF' })).toHaveAttribute('href', latest.pdfUrl);
  await expect(page.locator('body')).not.toContainText(new RegExp(`${forbiddenSourceName}|${forbiddenSourceUrl}`, 'i'));

  await page.getByPlaceholder(/Search topic/i).fill(latest.tags[0]);
  await expect(page.getByRole('heading', { name: latest.title })).toBeVisible();

  await expect
    .poll(async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(4);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('project explorer stays usable on mobile without horizontal overflow', async ({ page }) => {
    test.setTimeout(90_000);
    await gotoPortfolio(page);
  await openArchive(page);

    await page.locator('#projects').scrollIntoViewIfNeeded();

    await expect
      .poll(async () => {
        return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      })
      .toBeLessThanOrEqual(4);

    const projectSearch = page.getByLabel('Search projects');
    await projectSearch.fill('localarchive');

    const localArchiveCard = page.getByRole('link', {
      name: /Open project: LocalArchive/i
    });
    await expect(localArchiveCard).toBeVisible();

    const box = await localArchiveCard.boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(390);

    await page.screenshot({ path: 'test-results/home-mobile.png', fullPage: true });
  });
});

test('clicking the header name four times opens the hidden wind page', async ({ page }) => {
  test.setTimeout(60_000);
  await gotoPortfolio(page);

  const homeLink = page.getByRole('link', { name: 'Zakhar Pashkin' }).first();
  for (let i = 0; i < 4; i += 1) {
    await homeLink.click();
  }

  await expect(page).toHaveURL(/skill-wind/);
  await expect(page.getByRole('heading', { name: /The Wind Remembers/i })).toBeVisible();
});

test('skill wind standalone page renders across key responsive breakpoints', async ({ page }) => {
  test.setTimeout(120_000);
  const viewports = [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 960 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await gotoStandalone(page, 'skill-wind');

    await expect(page).toHaveTitle('The Wind Remembers - Portfolio Cover');
    await expect(page.getByRole('heading', { name: /The Wind Remembers/i })).toBeVisible();
    await expect(page.locator('.cover-stage__signature')).not.toContainText(/Zakhar Pashkin/i);
    await expect(page.getByText(/Skills are never only procedures/i)).toBeVisible();
    await expect(page.locator('.cover-stage')).toBeVisible();
    await expect(page.locator('#wind-canvas')).toHaveCount(1);
    await expect
      .poll(async () =>
        page.locator('.cover-stage__image').evaluate((img) => (img as HTMLImageElement).naturalWidth)
      )
      .toBeGreaterThan(0);

    const coverBox = await page.locator('.cover-stage').boundingBox();
    expect(coverBox?.width ?? 0).toBeGreaterThan(Math.min(300, viewport.width - 80));
    expect(coverBox?.height ?? 0).toBeGreaterThan(320);
    const coverHeadingBox = await page.getByRole('heading', { name: /The Wind Remembers/i }).boundingBox();
    if (coverBox && coverHeadingBox) {
      expect(coverHeadingBox.x).toBeGreaterThanOrEqual(coverBox.x - 1);
      expect(coverHeadingBox.x + coverHeadingBox.width).toBeLessThanOrEqual(coverBox.x + coverBox.width + 1);
    }
    if (viewport.width >= 768 && coverBox) {
      expect(coverBox.width / coverBox.height).toBeGreaterThan(1.75);
      expect(coverBox.width / coverBox.height).toBeLessThan(2.02);
    }

    await expect
      .poll(async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), {
        message: `Expected no horizontal overflow on skill wind page at ${viewport.width}px`,
      })
      .toBeLessThanOrEqual(4);
  }

  await expect
    .poll(async () =>
      page.locator('#wind-canvas').evaluate((node) => {
        const canvas = node as HTMLCanvasElement;
        const context = canvas.getContext('2d');
        if (!context || canvas.width === 0 || canvas.height === 0) return false;
        const left = Math.floor(canvas.width * 0.2);
        const top = Math.floor(canvas.height * 0.2);
        const width = Math.max(1, Math.floor(canvas.width * 0.6));
        const height = Math.max(1, Math.floor(canvas.height * 0.6));
        const pixels = context.getImageData(left, top, width, height).data;
        for (let i = 3; i < pixels.length; i += 4) {
          if (pixels[i] > 8) return true;
        }
        return false;
      })
    )
    .toBe(true);

  await expect(page.getByRole('link', { name: 'Return to portfolio' })).toHaveAttribute(
    'href',
    'https://zack-dev-cm.github.io/'
  );

  await page.screenshot({ path: 'test-results/skill-wind.png', fullPage: true });
});

test('skill wind cover capture mode fills a social banner viewport', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1200, height: 627 });
  await gotoStandalone(page, 'skill-wind?cover=1');

  const coverStage = page.locator('.cover-stage');
  await expect(page.getByRole('heading', { name: /The Wind Remembers/i })).toBeVisible();
  await expect(page.locator('.cover-stage__signature')).not.toContainText(/Zakhar Pashkin/i);
  await expect(page.locator('.threshold__copy')).toBeHidden();

  const box = await coverStage.boundingBox();
  expect(Math.round(box?.width ?? 0)).toBe(1200);
  expect(Math.round(box?.height ?? 0)).toBe(627);

  await expect
    .poll(async () =>
      page.locator('.cover-stage__image').evaluate((img) => (img as HTMLImageElement).naturalWidth)
    )
    .toBeGreaterThan(0);

  await page.screenshot({ path: 'test-results/skill-wind-cover.png', fullPage: true });
});


test('renamed curated projects supersede stale feed copy and removed metrics', async ({ page }) => {
  await page.route('**/portfolio-updates.json', async (route) => {
    const response = await route.fetch();
    const feed = await response.json();
    const agnitra = feed.projects.find((project: { id: number }) => project.id === 81);
    expect(agnitra).toBeTruthy();
    agnitra.title = 'Agnitra AI Inference Optimizer';
    agnitra.longDescription = 'Stale operational snapshot that must not replace curated project copy.';
    agnitra.benchmarks = [{ label: 'Old operational metric', value: '13', context: 'Stale feed' }];
    await route.fulfill({ response, json: feed });
  });
  const feedLoaded = page.waitForResponse('**/portfolio-updates.json');
  await gotoPortfolio(page);
  await openArchive(page);
  await feedLoaded;
  await page.getByLabel('Search projects').fill('agnitra');
  const cards = page.getByTestId('project-card').filter({ hasText: /Agnitra/i });
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Agnitra - ML Profiling & Optimization');
  await cards.first().click();
  const modal = page.getByRole('dialog');
  await expect(modal).toContainText('profiling path records model-layer shapes');
  await expect(modal).not.toContainText('Old operational metric');
  await expect(modal).not.toContainText('Stale operational snapshot');
  await expect(modal.getByRole('heading', { name: 'Benchmarks and analytics' })).toHaveCount(0);
});

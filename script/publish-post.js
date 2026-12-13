'use strict';
/**
 * Webora - scheduled blog publisher
 *
 * What it does (every run):
 *  1. Reads drafts/*.json  (files starting with "_" are ignored)
 *  2. Picks posts whose publishDate is today (IST) or earlier
 *  3. Builds <slug>.html from post-template.html + drafts/<name>.html
 *  4. Adds a blog card to index.html between BLOG_CARDS_START / BLOG_CARDS_END
 *  5. Moves the draft files to drafts/published/
 *
 * Safe to run many times: a post that is already published is never added twice.
 */

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const DRAFTS = path.join(ROOT, 'drafts');
const PUBLISHED = path.join(DRAFTS, 'published');
const INDEX = path.join(ROOT, 'index.html');
const TEMPLATE = path.join(ROOT, 'post-template.html');

const BASE_URL = 'https://bkandekar.github.io/webora-2';
const START = '<!-- BLOG_CARDS_START -->';
const END = '<!-- BLOG_CARDS_END -->';

// Must match the data-blog-filter values used by the filter buttons in index.html
const CATEGORIES = {
  'website-basics': 'Website Basics',
  'more-customers': 'More Customers Online',
  'industry-spotlights': 'Industry Spotlights',
  'success-stories': 'Client Success Stories'
};

const REQUIRED = [
  'slug', 'title', 'category', 'publishDate', 'readTime',
  'excerpt', 'metaDescription', 'image', 'imageAlt'
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function todayIST() {
  const d = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function displayDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return d + ' ' + MONTHS[m - 1] + ' ' + y;
}

function warn(msg) {
  console.log('::warning::' + msg);
}

function buildCard(p) {
  const label = CATEGORIES[p.category];
  return `          <article id="blog-${esc(p.slug)}" class="blog-card" data-category="${esc(p.category)}">
            <div class="blog-img-box">
              <img src="${esc(p.image)}" alt="${esc(p.imageAlt)}" width="600" height="340" loading="lazy" decoding="async" class="blog-cover-img">
            </div>
            <div class="blog-content">
              <div class="blog-meta-top">
                <span class="blog-category-badge">${esc(label)}</span>
                <span class="blog-read-time">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                  ${esc(p.readTime)}
                </span>
              </div>
              <span class="blog-date">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                Published: ${esc(displayDate(p.publishDate))}
              </span>
              <h3 class="blog-title">${esc(p.title)}</h3>
              <p class="blog-excerpt">${esc(p.excerpt)}</p>
              <div class="blog-footer-action">
                <a href="${esc(p.slug)}.html" class="btn btn-primary btn-sm">
                  Read Full Article
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                </a>
              </div>
            </div>
          </article>
`;
}

function buildPage(template, p, body) {
  const url = BASE_URL + '/' + p.slug + '.html';
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: p.title,
    description: p.metaDescription,
    image: BASE_URL + '/' + p.image,
    datePublished: p.publishDate,
    dateModified: p.publishDate,
    author: { '@type': 'Organization', name: 'Webora' },
    publisher: { '@type': 'Organization', name: 'Webora' },
    mainEntityOfPage: url
  }).replace(/</g, '\\u003c');

  const map = {
    '{{TITLE}}': esc(p.title),
    '{{META_DESCRIPTION}}': esc(p.metaDescription),
    '{{SLUG}}': p.slug,
    '{{BASE_URL}}': BASE_URL,
    '{{CATEGORY_LABEL}}': esc(CATEGORIES[p.category]),
    '{{READ_TIME}}': esc(p.readTime),
    '{{DATE_DISPLAY}}': esc(displayDate(p.publishDate)),
    '{{IMAGE}}': esc(p.image),
    '{{IMAGE_ALT}}': esc(p.imageAlt),
    '{{JSON_LD}}': jsonLd,
    '{{CONTENT}}': body
  };

  let out = template;
  for (const key of Object.keys(map)) {
    out = out.split(key).join(map[key]);
  }
  return out;
}

function main() {
  if (!fs.existsSync(DRAFTS)) {
    console.log('No drafts folder found. Nothing to do.');
    return;
  }

  const today = process.env.PUBLISH_DATE && /^\d{4}-\d{2}-\d{2}$/.test(process.env.PUBLISH_DATE)
    ? process.env.PUBLISH_DATE
    : todayIST();
  console.log('Publishing posts due on or before: ' + today);

  const files = fs.readdirSync(DRAFTS, { withFileTypes: true })
    .filter(f => f.isFile() && f.name.endsWith('.json') && !f.name.startsWith('_'))
    .map(f => f.name)
    .sort();

  const due = [];
  for (const file of files) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(DRAFTS, file), 'utf8'));
      if (data.publishDate && data.publishDate <= today) {
        due.push({ file, base: file.replace(/\.json$/, ''), data });
      }
    } catch (e) {
      warn('Could not read ' + file + ': ' + e.message);
    }
  }

  if (!due.length) {
    console.log('No posts are due today.');
    return;
  }

  // Oldest first, so the newest post ends up at the top of the blog grid
  due.sort((a, b) => a.data.publishDate.localeCompare(b.data.publishDate) || a.file.localeCompare(b.file));

  let index = fs.readFileSync(INDEX, 'utf8');
  if (!index.includes(START) || !index.includes(END)) {
    console.log('::error::index.html is missing ' + START + ' and/or ' + END);
    process.exit(1);
  }
  if (!fs.existsSync(TEMPLATE)) {
    console.log('::error::post-template.html not found in the repository root');
    process.exit(1);
  }
  const template = fs.readFileSync(TEMPLATE, 'utf8');

  fs.mkdirSync(PUBLISHED, { recursive: true });
  let count = 0;

  for (const item of due) {
    const p = item.data;
    const name = item.file;

    const missing = REQUIRED.filter(k => !p[k] || !String(p[k]).trim());
    if (missing.length) { warn(name + ': missing fields: ' + missing.join(', ')); continue; }
    if (!/^[a-z0-9-]+$/.test(p.slug)) { warn(name + ': slug must use only lowercase letters, numbers and hyphens'); continue; }
    if (!CATEGORIES[p.category]) { warn(name + ': unknown category "' + p.category + '"'); continue; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.publishDate)) { warn(name + ': publishDate must look like 2026-12-14'); continue; }

    const bodyFile = path.join(DRAFTS, item.base + '.html');
    if (!fs.existsSync(bodyFile)) { warn(name + ': article file drafts/' + item.base + '.html not found'); continue; }
    if (!fs.existsSync(path.join(ROOT, p.image))) { warn(name + ': image ' + p.image + ' is not uploaded yet'); continue; }

    const pageFile = path.join(ROOT, p.slug + '.html');
    const cardExists = index.includes('id="blog-' + p.slug + '"');

    if (fs.existsSync(pageFile) && cardExists) {
      console.log(p.slug + ' is already live. Archiving its draft files.');
    } else if (fs.existsSync(pageFile)) {
      warn(name + ': ' + p.slug + '.html already exists in the repository. Change the slug.');
      continue;
    } else {
      const body = fs.readFileSync(bodyFile, 'utf8');
      fs.writeFileSync(pageFile, buildPage(template, p, body), 'utf8');
      if (!cardExists) {
        index = index.replace(START, () => START + '\n' + buildCard(p));
      }
      console.log('Published: ' + p.slug + ' (' + p.publishDate + ')');
      count++;
    }

    fs.renameSync(path.join(DRAFTS, name), path.join(PUBLISHED, name));
    fs.renameSync(bodyFile, path.join(PUBLISHED, item.base + '.html'));
  }

  if (count > 0) {
    fs.writeFileSync(INDEX, index, 'utf8');
  }
  console.log('Done. Newly published posts: ' + count);
}

main();

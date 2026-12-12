const fs = require('fs');
const path = require('path');

// ====================== CONFIG ======================
const TEMPLATE_FILE = 'basics-pricing.html';   // तुमची टेम्पलेट फाईल
const DRAFTS_DIR = 'drafts';
// ====================================================

if (!fs.existsSync(DRAFTS_DIR)) {
  fs.mkdirSync(DRAFTS_DIR);
  console.log('Created drafts/ folder');
}

const args = process.argv.slice(2);

if (args.length < 3) {
  console.log(`
Usage:
  node create-scheduled-post.js "Post Title" "slug-name" "YYYY-MM-DD" [category] [readTime]

Example:
  node create-scheduled-post.js "How to Get More WhatsApp Leads" "more-customers-whatsapp-leads" "2026-12-13" more-customers 5
`);
  process.exit(1);
}

const title = args[0];
const slug = args[1].replace(/\.html$/, '');
const publishDate = args[2];
const category = args[3] || 'website-basics';
const readTime = args[4] || '6';

const categoryLabels = {
  'website-basics': 'Website Basics',
  'more-customers': 'More Customers Online',
  'industry-spotlights': 'Industry Spotlights',
  'success-stories': 'Client Success Stories'
};

const categoryLabel = categoryLabels[category] || 'Website Basics';

// Create HTML from template
let template = fs.readFileSync(TEMPLATE_FILE, 'utf8');

template = template
  .replace(/<title>.*?<\/title>/, `<title>${title} | Webora</title>`)
  .replace(/name="description" content=".*?"/, `name="description" content="${title} - Practical guide for local businesses in Maharashtra."`)
  .replace(/rel="canonical" href=".*?"/, `rel="canonical" href="https://bkandekar.github.io/webora-2/${slug}.html"`)
  .replace(/og:title" content=".*?"/, `og:title" content="${title}"`)
  .replace(/og:url" content=".*?"/, `og:url" content="https://bkandekar.github.io/webora-2/${slug}.html"`)
  .replace(/og:image" content=".*?"/, `og:image" content="https://bkandekar.github.io/webora-2/images/${slug}.webp"`)
  .replace(/<h1>.*?<\/h1>/, `<h1>${title}</h1>`)
  .replace(/Website Basics|More Customers Online|Industry Spotlights|Client Success Stories/, categoryLabel)
  .replace(/\d+ min read/, `${readTime} min read`)
  .replace(/src="images\/.*?"/, `src="images/${slug}.webp"`);

// Placeholder content
const placeholder = `
  <p>Write your introduction here...</p>

  <div class="quick">
    <strong>Quick Answer:</strong> Add your key takeaway here.
  </div>

  <h2 id="section-1">Section 1</h2>
  <p>Content goes here...</p>

  <h2 id="section-2">Section 2</h2>
  <p>Content goes here...</p>

  <h2 id="key-takeaway">Key Takeaway</h2>
  <ul>
    <li>Point 1</li>
    <li>Point 2</li>
  </ul>
`;

template = template.replace(/<article>[\s\S]*?<\/article>/, `<article>\n${placeholder}\n</article>`);

const htmlPath = path.join(DRAFTS_DIR, `${slug}.html`);
fs.writeFileSync(htmlPath, template);
console.log(`Created → ${htmlPath}`);

// Create JSON metadata
const meta = {
  title: title,
  slug: slug,
  category: category,
  readTime: readTime,
  publishDate: publishDate,
  excerpt: "Add a short compelling excerpt here (1-2 lines).",
  image: `${slug}.webp`
};

const jsonPath = path.join(DRAFTS_DIR, `${slug}.json`);
fs.writeFileSync(jsonPath, JSON.stringify(meta, null, 2));
console.log(`Created → ${jsonPath}`);

console.log(`\nNext steps:`);
console.log(`1. Edit content → drafts/${slug}.html`);
console.log(`2. Update excerpt → drafts/${slug}.json`);
console.log(`3. Add image → images/${slug}.webp`);
console.log(`4. This post will auto-publish on ${publishDate}`);

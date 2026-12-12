const fs = require('fs');
const path = require('path');

// ====================== CONFIG ======================
const DRAFTS_DIR = 'drafts';
const INDEX_FILE = 'index.html';
// ====================================================

const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
console.log(`Looking for posts to publish on: ${today}`);

const categoryLabels = {
  'website-basics': 'Website Basics',
  'more-customers': 'More Customers Online',
  'industry-spotlights': 'Industry Spotlights',
  'success-stories': 'Client Success Stories'
};

function getDrafts() {
  if (!fs.existsSync(DRAFTS_DIR)) {
    console.log('No drafts folder found.');
    return [];
  }

  const files = fs.readdirSync(DRAFTS_DIR);
  const jsonFiles = files.filter(f => f.endsWith('.json'));

  return jsonFiles.map(file => {
    const meta = JSON.parse(fs.readFileSync(path.join(DRAFTS_DIR, file), 'utf8'));
    meta._jsonFile = file;
    meta._htmlFile = file.replace('.json', '.html');
    return meta;
  });
}

function createBlogCard(meta) {
  const categoryLabel = categoryLabels[meta.category] || 'Website Basics';
  const publishDateFormatted = new Date(meta.publishDate).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  return `
          <article id="blog-\( {meta.slug}" class="blog-card" data-category=" \){meta.category}">
            <div class="blog-img-box">
              <img src="images/\( {meta.image || meta.slug + '.webp'}" alt=" \){meta.title}" width="600" height="340" loading="lazy" decoding="async" class="blog-cover-img">
            </div>
            <div class="blog-content">
              <div class="blog-meta-top">
                <span class="blog-category-badge">${categoryLabel}</span>
                <span class="blog-read-time">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                  ${meta.readTime || '6'} min read
                </span>
              </div>
              <span class="blog-date">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                Published: ${publishDateFormatted}
              </span>
              <h3 class="blog-title">${meta.title}</h3>
              <p class="blog-excerpt">${meta.excerpt || ''}</p>
              <div class="blog-footer-action">
                <a href="${meta.slug}.html" class="btn btn-primary btn-sm">
                  Read Full Article
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                </a>
              </div>
            </div>
          </article>`;
}

function publishPost(meta) {
  const htmlPath = path.join(DRAFTS_DIR, meta._htmlFile);
  const jsonPath = path.join(DRAFTS_DIR, meta._jsonFile);
  const targetHtml = `${meta.slug}.html`;

  if (!fs.existsSync(htmlPath)) {
    console.log(`HTML file not found: ${htmlPath}`);
    return false;
  }

  // Move HTML to root
  fs.copyFileSync(htmlPath, targetHtml);
  console.log(`Moved → ${targetHtml}`);

  // Add card to index.html
  let indexContent = fs.readFileSync(INDEX_FILE, 'utf8');
  const card = createBlogCard(meta);

  if (indexContent.includes('class="blog-grid"')) {
    indexContent = indexContent.replace(
      /(<div class="blog-grid">)/,
      `$1\n${card}`
    );
    fs.writeFileSync(INDEX_FILE, indexContent);
    console.log('Card added to index.html');
  } else {
    console.log('Could not find .blog-grid in index.html');
  }

  // Remove from drafts
  fs.unlinkSync(htmlPath);
  fs.unlinkSync(jsonPath);
  console.log(`Removed from drafts`);

  return true;
}

// ========== MAIN ==========
const drafts = getDrafts();
const todayPosts = drafts.filter(d => d.publishDate === today);

if (todayPosts.length === 0) {
  console.log('No posts scheduled for today.');
  process.exit(0);
}

console.log(`Found ${todayPosts.length} post(s) for today.\n`);

todayPosts.forEach(post => {
  console.log(`Publishing: ${post.title}`);
  publishPost(post);
  console.log('---');
});

console.log('All done!');

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Read the unique broken links
const brokenLinks = fs.readFileSync('unique-broken-links.txt', 'utf8')
  .split('\n')
  .filter(link => link.trim() !== '');

console.log(`Found ${brokenLinks.length} unique broken links to fix`);

// Find all .md and .mdx files excluding node_modules and astro.config.mjs
const findFiles = () => {
  const output = execSync('find src/content/docs -type f \\( -name "*.md" -o -name "*.mdx" \\)', { encoding: 'utf8' });
  return output.split('\n').filter(f => f.trim() !== '');
};

const files = findFiles();
console.log(`Found ${files.length} files to check`);

let totalReplacements = 0;

// Process each file
files.forEach(filePath => {
  let content = fs.readFileSync(filePath, 'utf8');
  let originalContent = content;
  let fileReplacements = 0;

  // For each broken link, replace it with the version with trailing slash
  brokenLinks.forEach(link => {
    if (!link) return;
    
    // Skip if link already ends with /
    if (link.endsWith('/')) return;
    
    const escapedLink = escapeRegex(link);
    const fullPathLink = `/kuzu/docs${link}`;
    const escapedFullPathLink = escapeRegex(fullPathLink);
    
    // Create regex patterns to match the link in different contexts
    const patterns = [
      // Match in href attribute: href="/link"
      { regex: new RegExp(`href="${escapedLink}"`, 'g'), replacement: `href="${link}/"` },
      // Match in href attribute with full path: href="/kuzu/docs/link"
      { regex: new RegExp(`href="${escapedFullPathLink}"`, 'g'), replacement: `href="${fullPathLink}/"` },
      // Match in src attribute: src="/link"
      { regex: new RegExp(`src="${escapedLink}"`, 'g'), replacement: `src="${link}/"` },
      // Match in src attribute with full path: src="/kuzu/docs/link"
      { regex: new RegExp(`src="${escapedFullPathLink}"`, 'g'), replacement: `src="${fullPathLink}/"` },
      // Match in markdown image syntax: ![text](/link)
      { regex: new RegExp(`!\\[[^\\]]*\\]\\(${escapedLink}\\)`, 'g'), replacement: (match) => match.replace(new RegExp(`\\(${escapedLink}\\)`), `(${link}/)`) },
      // Match in markdown image syntax with full path: ![text](/kuzu/docs/link)
      { regex: new RegExp(`!\\[[^\\]]*\\]\\(${escapedFullPathLink}\\)`, 'g'), replacement: (match) => match.replace(new RegExp(`\\(${escapedFullPathLink}\\)`), `(${fullPathLink}/)`) },
      // Match in markdown link syntax: ](link)
      { regex: new RegExp(`\\]\\(${escapedLink}\\)`, 'g'), replacement: `](${link}/)` },
      // Match in markdown link syntax with full path: ](/kuzu/docs/link)
      { regex: new RegExp(`\\]\\(${escapedFullPathLink}\\)`, 'g'), replacement: `](${fullPathLink}/)` },
      // Match in markdown link syntax with anchor: ](link#anchor)
      { regex: new RegExp(`\\]\\(${escapedLink}(#[^)]+)\\)`, 'g'), replacement: (match, anchor) => `](${link}/${anchor})` },
      // Match in markdown link syntax with full path and anchor: ](/kuzu/docs/link#anchor)
      { regex: new RegExp(`\\]\\(${escapedFullPathLink}(#[^)]+)\\)`, 'g'), replacement: (match, anchor) => `](${fullPathLink}/${anchor})` },
    ];

    patterns.forEach(({ regex, replacement }) => {
      const matches = content.match(regex);
      if (matches) {
        const count = matches.length;
        if (typeof replacement === 'function') {
          content = content.replace(regex, replacement);
        } else {
          content = content.replace(regex, replacement);
        }
        fileReplacements += count;
      }
    });
  });

  // Write back if there were changes
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✓ Fixed ${fileReplacements} links in ${filePath}`);
    totalReplacements += fileReplacements;
  }
});

console.log(`\n✓ Total replacements: ${totalReplacements}`);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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
    
    // Create regex patterns to match the link in different contexts
    // Match in markdown links [text](link) or just as plain link
    const patterns = [
      // Match in markdown link syntax: ](link)
      new RegExp(`\\]\\(${escapeRegex(link)}\\)`, 'g'),
      // Match in markdown link syntax with anchor: ](link#anchor)
      new RegExp(`\\]\\(${escapeRegex(link)}(#[^)]+)\\)`, 'g'),
    ];

    patterns.forEach((pattern, index) => {
      if (index === 0) {
        // Replace ](link) with ](link/)
        const newContent = content.replace(pattern, `](${link}/)`);
        if (newContent !== content) {
          const count = (content.match(pattern) || []).length;
          fileReplacements += count;
          content = newContent;
        }
      } else if (index === 1) {
        // Replace ](link#anchor) with ](link/#anchor)
        const matches = content.match(pattern);
        if (matches) {
          matches.forEach(match => {
            const anchor = match.match(/#[^)]+/)[0];
            const replacement = `](${link}/${anchor})`;
            content = content.replace(match, replacement);
            fileReplacements++;
          });
        }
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


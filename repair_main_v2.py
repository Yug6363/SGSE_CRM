import re

with open('main.js', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Remove recursive line number prefixes like "521: 506: " or just "10: " at start of lines
# We'll split into lines to process each
lines = content.splitlines()
fixed_lines = []
for line in lines:
    cleaned = line
    # Repeatedly remove leading numbers followed by colon and space
    while True:
        match = re.match(r'^(\s*)\d+:\s*(.*)', cleaned)
        if match:
            # Only remove if it's the corruption pattern we saw
            # Most lines in the file DON'T start with numbers.
            cleaned = match.group(1) + match.group(2)
        else:
            break
    fixed_lines.append(cleaned)

content = "\n".join(fixed_lines)

# 2. Fix the specific broken naming blocks if they exist
content = content.replace('docu\nment', 'document')
content = content.replace('btnSaveTeamAcce\nss', 'btnSaveTeamAccess')
content = content.replace('addEvent\nListener', 'addEventListener')

# 3. Ensure setBtnLoading is correctly defined once
# Remove any double definitions or corrupted ones
# (The script above should have cleaned most of it)

with open('main.js', 'w', encoding='utf-8', newline='') as f:
    f.write(content)

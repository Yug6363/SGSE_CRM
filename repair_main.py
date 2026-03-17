import re

with open('main.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    # Remove prefix like "9: 10: " or "329: 311: "
    cleaned = re.sub(r'^\s*\d+:\s*\d+:\s*', '', line)
    # Also handle single prefix if any slipped in
    # but be careful not to break valid code like "label: "
    # The corruption pattern seems to be specifically \d+: \d+:
    new_lines.append(cleaned)

with open('main.js', 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

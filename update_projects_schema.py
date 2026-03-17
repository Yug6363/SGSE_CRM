import json
import os

filepath = r'd:\Cursor\SGSE_CRM\projects.json'

if os.path.exists(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        projects = json.load(f)
    
    for proj in projects:
        if 'currentStepIndex' not in proj:
            # Map existing status to step index if possible, otherwise default to 0
            # For now, let's just default to 0 to be safe and consistent with the user's request for "MSEB Sanctions"
            proj['currentStepIndex'] = 0
            
    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(projects, f, indent=2)
    print("Updated projects.json successfully.")
else:
    print("projects.json not found.")

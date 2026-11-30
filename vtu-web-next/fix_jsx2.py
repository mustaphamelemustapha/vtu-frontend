import os
import re

directories = ['src']

def fix_jsx_in_file(path):
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    original = content
    
    # fix alt=`...`
    content = re.sub(r'([a-zA-Z]+)=`([^`]*)`', r'\1={`\2`}', content)
    
    # fix value="{...}"
    content = content.replace('value="{process.env.NEXT_PUBLIC_SUPPORT_EMAIL || \\"support@vtumaster.com\\"}"', 'value={process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@vtumaster.com"}')
    content = content.replace('value="{process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@vtumaster.com"}"', 'value={process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@vtumaster.com"}')
    
    # check for nested string escaping issue
    
    if content != original:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Fixed JSX strings in {path}")

for d in directories:
    for root, dirs, files in os.walk(d):
        for f in files:
            if not f.endswith(('.jsx', '.js', '.ts', '.tsx')):
                continue
            fix_jsx_in_file(os.path.join(root, f))

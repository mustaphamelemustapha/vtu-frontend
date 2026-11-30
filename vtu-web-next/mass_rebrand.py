import os
import re

directories = [
    'src',
]

def replace_in_file(path):
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    original = content

    # 1. Replace logo paths
    content = re.sub(r'"/brand/KullomaData\.jpeg"', r'process.env.NEXT_PUBLIC_LOGO_URL || "/brand/KullomaData.jpeg"', content)
    
    # 2. JSX text KULLOMA DATA
    content = re.sub(r'>\s*KULLOMA DATA\s*<', r'>{process.env.NEXT_PUBLIC_APP_NAME || "Kulloma Data"}<', content)
    
    # 3. String literals containing KULLOMA DATA
    # e.g. "KULLOMA DATA Admin" -> `${process.env.NEXT_PUBLIC_APP_NAME || "Kulloma Data"} Admin`
    # We will just replace 'KULLOMA DATA' inside quotes with the variable.
    # A bit tricky. Let's just do it directly.
    content = re.sub(r"'([^']*)KULLOMA DATA([^']*)'", r"`\1${process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'}\2`", content)
    content = re.sub(r'"([^"]*)KULLOMA DATA([^"]*)"', r"`\1${process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'}\2`", content)
    
    # JSX text ending with KULLOMA DATA
    content = re.sub(r'New to KULLOMA DATA\?', r'New to {process.env.NEXT_PUBLIC_APP_NAME || "Kulloma Data"}?', content)
    content = re.sub(r'KULLOMA DATA for everyday payments', r'{process.env.NEXT_PUBLIC_APP_NAME || "Kulloma Data"} for everyday payments', content)
    
    # 4. URLs
    content = re.sub(r"'https://kullomadata\.com([^']*)'", r"(process.env.NEXT_PUBLIC_SITE_URL || 'https://kullomadata.com') + '\1'", content)
    content = re.sub(r"url\.hostname === 'kullomadata\.com'", r"url.hostname === (process.env.NEXT_PUBLIC_DOMAIN || 'kullomadata.com')", content)
    content = re.sub(r"url\.hostname = 'kullomadata\.com'", r"url.hostname = process.env.NEXT_PUBLIC_DOMAIN || 'kullomadata.com'", content)

    # 5. Support Emails
    content = re.sub(r'mmtechglobe@gmail\.com', r'{process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@vtumaster.com"}', content)
    content = re.sub(r'kullomadata@gmail\.com', r'{process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@vtumaster.com"}', content)
    
    # 6. Specific doc texts
    content = content.replace("KULLOMA DATA Developers", "{process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'} Developers")
    content = content.replace("KULLOMA DATA user.", "{process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'} user.")
    content = content.replace("KULLOMA DATA developer", "{process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'} developer")
    content = content.replace("KULLOMA DATA home", "{process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'} home")
    content = content.replace("KULLOMA DATA is a Nigerian", "{process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'} is a Nigerian")
    content = content.replace("© 2026 KULLOMA DATA.", "© 2026 {process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'}.")
    
    # Fix nested templates where we replaced inside strings
    # E.g. `KULLOMA DATA-Receipt-${safeFileName(receipt.reference)}.pdf` -> `${process.env.NEXT_PUBLIC_APP_NAME || 'Kulloma Data'}-Receipt-${safeFileName(receipt.reference)}.pdf`
    # Already handled by the regex.
    
    if content != original:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Updated {path}")

for d in directories:
    for root, dirs, files in os.walk(d):
        for f in files:
            if not f.endswith(('.jsx', '.js', '.ts', '.tsx')):
                continue
            replace_in_file(os.path.join(root, f))

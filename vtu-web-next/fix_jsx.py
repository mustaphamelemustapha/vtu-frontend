import os

directories = [
    'src',
]

def fix_jsx_in_file(path):
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    original = content
    
    content = content.replace(
        'src=process.env.NEXT_PUBLIC_LOGO_URL || "/brand/KullomaData.jpeg"',
        'src={process.env.NEXT_PUBLIC_LOGO_URL || "/brand/KullomaData.jpeg"}'
    )
    content = content.replace(
        'alt="${process.env.NEXT_PUBLIC_APP_NAME || \'Kulloma Data\'} logo"',
        'alt={`${process.env.NEXT_PUBLIC_APP_NAME || \'Kulloma Data\'} logo`}'
    )
    content = content.replace(
        'alt="${process.env.NEXT_PUBLIC_APP_NAME || \'Kulloma Data\'}"',
        'alt={process.env.NEXT_PUBLIC_APP_NAME || \'Kulloma Data\'}'
    )
    content = content.replace(
        'alt=`${process.env.NEXT_PUBLIC_APP_NAME || \'Kulloma Data\'} logo`',
        'alt={`${process.env.NEXT_PUBLIC_APP_NAME || \'Kulloma Data\'} logo`}'
    )
    
    if content != original:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Fixed {path}")

for d in directories:
    for root, dirs, files in os.walk(d):
        for f in files:
            if not f.endswith(('.jsx', '.js', '.ts', '.tsx')):
                continue
            fix_jsx_in_file(os.path.join(root, f))

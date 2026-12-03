#!/usr/bin/env python3
"""
Generate PWA screenshots and iOS splash screens for Nexo PMS
Uses PIL/Pillow to create branded mockups that match the app's design system
"""

from PIL import Image, ImageDraw, ImageFont
import os

# Nexo PMS brand colors (from globals.css)
CANVAS_COLOR = "#f8fafc"       # var(--color-canvas) ~ oklch(97.5% 0.006 15)
SURFACE_COLOR = "#ffffff"      # var(--color-surface-raised) ~ white
ACCENT_COLOR = "#e74c8b"       # var(--color-accent) Rose theme ~ oklch(62% 0.18 10)
TEXT_COLOR = "#0f172a"         # var(--color-text) ~ slate-900
TEXT_MUTED = "#64748b"         # var(--color-text-muted) ~ slate-500
BORDER_COLOR = "#e2e8f0"       # var(--color-border) ~ slate-200

PUBLIC_DIR = os.path.join(os.path.dirname(__file__), "..", "public")
os.makedirs(PUBLIC_DIR, exist_ok=True)

def try_load_font(size):
    """Try to load IBM Plex Sans Thai, fallback to system default"""
    try:
        return ImageFont.truetype("/Users/luckybear/Library/Fonts/IBMPlexSansThai-Regular.ttf", size)
    except:
        try:
            return ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", size)
        except:
            return ImageFont.load_default()

def draw_rounded_rect(draw, xy, radius, fill, outline=None, width=1):
    """Draw rounded rectangle"""
    x1, y1, x2, y2 = xy
    draw.rectangle([x1 + radius, y1, x2 - radius, y2], fill=fill)
    draw.rectangle([x1, y1 + radius, x2, y2 - radius], fill=fill)
    
    # Corners
    draw.pieslice([x1, y1, x1 + radius*2, y1 + radius*2], 180, 270, fill=fill)
    draw.pieslice([x2 - radius*2, y1, x2, y1 + radius*2], 270, 360, fill=fill)
    draw.pieslice([x1, y2 - radius*2, x1 + radius*2, y2], 90, 180, fill=fill)
    draw.pieslice([x2 - radius*2, y2 - radius*2, x2, y2], 0, 90, fill=fill)
    
    if outline:
        draw.arc([x1, y1, x1 + radius*2, y1 + radius*2], 180, 270, fill=outline, width=width)
        draw.arc([x2 - radius*2, y1, x2, y1 + radius*2], 270, 360, fill=outline, width=width)
        draw.arc([x1, y2 - radius*2, x1 + radius*2, y2], 90, 180, fill=outline, width=width)
        draw.arc([x2 - radius*2, y2 - radius*2, x2, y2], 0, 90, fill=outline, width=width)
        draw.line([x1 + radius, y1, x2 - radius, y1], fill=outline, width=width)
        draw.line([x1 + radius, y2, x2 - radius, y2], fill=outline, width=width)
        draw.line([x1, y1 + radius, x1, y2 - radius], fill=outline, width=width)
        draw.line([x2, y1 + radius, x2, y2 - radius], fill=outline, width=width)

def create_mobile_screenshot():
    """Generate mobile screenshot (390x844 — iPhone 12/13/14 standard size)"""
    print("Creating mobile screenshot...")
    img = Image.new("RGB", (390, 844), CANVAS_COLOR)
    draw = ImageDraw.Draw(img)
    
    # Top bar (mobile header mockup)
    draw.rectangle([0, 0, 390, 52], fill=SURFACE_COLOR)
    draw.line([0, 52, 390, 52], fill=BORDER_COLOR, width=1)
    
    # Logo + title in header
    draw.ellipse([16, 14, 40, 38], fill=ACCENT_COLOR)
    font_title = try_load_font(16)
    draw.text((48, 20), "Nexo PMS", fill=TEXT_COLOR, font=font_title)
    
    # Content area — Dashboard mockup
    y_offset = 68
    
    # Page title
    font_heading = try_load_font(20)
    draw.text((16, y_offset), "Dashboard", fill=TEXT_COLOR, font=font_heading)
    y_offset += 40
    
    # KPI cards
    card_spacing = 12
    card_height = 72
    card_width = (390 - 16*2 - card_spacing) // 2
    
    kpis = [
        ("฿1.2M", "ยอดขายจริง"),
        ("฿1.5M", "เป้ายอดขาย"),
        ("12", "สินค้าทั้งหมด"),
        ("45", "Content โพสต์แล้ว"),
    ]
    
    for i, (value, label) in enumerate(kpis):
        col = i % 2
        row = i // 2
        x = 16 + col * (card_width + card_spacing)
        y = y_offset + row * (card_height + card_spacing)
        
        draw_rounded_rect(draw, [x, y, x + card_width, y + card_height], 10, fill=SURFACE_COLOR, outline=BORDER_COLOR, width=1)
        
        font_value = try_load_font(22)
        font_label = try_load_font(11)
        draw.text((x + 12, y + 12), value, fill=ACCENT_COLOR, font=font_value)
        draw.text((x + 12, y + 44), label, fill=TEXT_MUTED, font=font_label)
    
    y_offset += 2 * (card_height + card_spacing) + 20
    
    # Products section heading
    font_subhead = try_load_font(16)
    draw.text((16, y_offset), "Products", fill=TEXT_COLOR, font=font_subhead)
    y_offset += 32
    
    # Product list mockup (3 items)
    for i in range(3):
        y = y_offset + i * 60
        draw_rounded_rect(draw, [16, y, 390 - 16, y + 52], 10, fill=SURFACE_COLOR, outline=BORDER_COLOR, width=1)
        
        font_name = try_load_font(14)
        font_meta = try_load_font(11)
        draw.text((28, y + 10), f"สินค้า #{i+1}", fill=TEXT_COLOR, font=font_name)
        draw.text((28, y + 30), "เปิดขาย", fill=TEXT_MUTED, font=font_meta)
    
    # Bottom navigation bar mockup
    nav_height = 60
    draw.rectangle([0, 844 - nav_height, 390, 844], fill=SURFACE_COLOR)
    draw.line([0, 844 - nav_height, 390, 844 - nav_height], fill=BORDER_COLOR, width=1)
    
    # Save
    path = os.path.join(PUBLIC_DIR, "screenshot-mobile.png")
    img.save(path, "PNG", optimize=True)
    print(f"✅ Saved {path}")
    return path

def create_desktop_screenshot():
    """Generate desktop screenshot (1280x800)"""
    print("Creating desktop screenshot...")
    img = Image.new("RGB", (1280, 800), CANVAS_COLOR)
    draw = ImageDraw.Draw(img)
    
    # Sidebar (240px wide)
    sidebar_width = 240
    draw.rectangle([0, 0, sidebar_width, 800], fill=SURFACE_COLOR)
    draw.line([sidebar_width, 0, sidebar_width, 800], fill=BORDER_COLOR, width=1)
    
    # Sidebar logo
    draw.ellipse([20, 20, 52, 52], fill=ACCENT_COLOR)
    font_logo = try_load_font(16)
    draw.text((64, 28), "Nexo PMS", fill=TEXT_COLOR, font=font_logo)
    
    # Sidebar nav items (mockup)
    nav_items = ["Dashboard", "Products", "Content", "Ads", "Sales"]
    font_nav = try_load_font(14)
    y_nav = 100
    for item in nav_items:
        fill_color = ACCENT_COLOR if item == "Dashboard" else TEXT_MUTED
        draw.text((32, y_nav), item, fill=fill_color, font=font_nav)
        y_nav += 40
    
    # Main content area
    content_x = sidebar_width + 32
    content_y = 32
    content_width = 1280 - sidebar_width - 64
    
    # Page title
    font_heading = try_load_font(28)
    draw.text((content_x, content_y), "Dashboard", fill=TEXT_COLOR, font=font_heading)
    content_y += 60
    
    # KPI cards (4 columns)
    card_width = (content_width - 3*16) // 4
    card_height = 100
    
    kpis = [
        ("฿1.2M", "ยอดขายจริง"),
        ("฿1.5M", "เป้ายอดขาย"),
        ("฿280K", "งบ Ads คงเหลือ"),
        ("324", "Leads รวม"),
    ]
    
    for i, (value, label) in enumerate(kpis):
        x = content_x + i * (card_width + 16)
        y = content_y
        
        draw_rounded_rect(draw, [x, y, x + card_width, y + card_height], 12, fill=SURFACE_COLOR, outline=BORDER_COLOR, width=1)
        
        font_value = try_load_font(26)
        font_label = try_load_font(12)
        draw.text((x + 16, y + 20), value, fill=ACCENT_COLOR, font=font_value)
        draw.text((x + 16, y + 60), label, fill=TEXT_MUTED, font=font_label)
    
    content_y += card_height + 32
    
    # Table mockup
    font_table_head = try_load_font(13)
    draw.text((content_x, content_y), "สินค้าทั้งหมด", fill=TEXT_COLOR, font=font_table_head)
    content_y += 32
    
    # Table header
    table_x = content_x
    table_width = content_width
    draw_rounded_rect(draw, [table_x, content_y, table_x + table_width, content_y + 40], 10, fill=SURFACE_COLOR, outline=BORDER_COLOR, width=1)
    
    font_th = try_load_font(12)
    draw.text((table_x + 16, content_y + 12), "สินค้า", fill=TEXT_MUTED, font=font_th)
    draw.text((table_x + 300, content_y + 12), "ประเภท", fill=TEXT_MUTED, font=font_th)
    draw.text((table_x + 500, content_y + 12), "สถานะ", fill=TEXT_MUTED, font=font_th)
    draw.text((table_x + 700, content_y + 12), "ผู้รับผิดชอบ", fill=TEXT_MUTED, font=font_th)
    
    content_y += 40
    
    # Table rows (5 rows)
    font_td = try_load_font(13)
    for i in range(5):
        y = content_y + i * 48
        draw_rounded_rect(draw, [table_x, y, table_x + table_width, y + 44], 10, fill=SURFACE_COLOR, outline=BORDER_COLOR, width=1)
        
        draw.text((table_x + 16, y + 14), f"สินค้า #{i+1}", fill=TEXT_COLOR, font=font_td)
        draw.text((table_x + 300, y + 14), "หลักสูตร", fill=TEXT_MUTED, font=font_td)
        draw.text((table_x + 500, y + 14), "เปิดขาย", fill=ACCENT_COLOR, font=font_td)
        draw.text((table_x + 700, y + 14), "ทีมการตลาด", fill=TEXT_MUTED, font=font_td)
    
    # Save
    path = os.path.join(PUBLIC_DIR, "screenshot-desktop.png")
    img.save(path, "PNG", optimize=True)
    print(f"✅ Saved {path}")
    return path

def create_ios_splash(width, height, name):
    """Generate iOS splash screen with centered logo"""
    print(f"Creating iOS splash {name} ({width}x{height})...")
    img = Image.new("RGB", (width, height), CANVAS_COLOR)
    draw = ImageDraw.Draw(img)
    
    # Centered logo circle
    logo_size = min(width, height) // 4
    logo_x = (width - logo_size) // 2
    logo_y = (height - logo_size) // 2
    
    draw.ellipse([logo_x, logo_y, logo_x + logo_size, logo_y + logo_size], fill=ACCENT_COLOR)
    
    # "N" text
    font_size = logo_size // 2
    font_logo = try_load_font(font_size)
    
    # Center text in circle
    bbox = draw.textbbox((0, 0), "N", font=font_logo)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]
    text_x = logo_x + (logo_size - text_w) // 2
    text_y = logo_y + (logo_size - text_h) // 2 - font_size // 8
    
    draw.text((text_x, text_y), "N", fill="white", font=font_logo)
    
    # App name below logo
    font_name = try_load_font(font_size // 3)
    app_name = "Nexo PMS"
    bbox = draw.textbbox((0, 0), app_name, font=font_name)
    text_w = bbox[2] - bbox[0]
    text_x = (width - text_w) // 2
    text_y = logo_y + logo_size + 24
    
    draw.text((text_x, text_y), app_name, fill=TEXT_COLOR, font=font_name)
    
    # Save
    path = os.path.join(PUBLIC_DIR, f"apple-splash-{name}.png")
    img.save(path, "PNG", optimize=True)
    print(f"✅ Saved {path}")
    return path

def main():
    print("🎨 Generating PWA assets for Nexo PMS\n")
    
    # Screenshots
    create_mobile_screenshot()
    create_desktop_screenshot()
    
    # iOS splash screens — prioritize most common devices
    # Reference: https://developer.apple.com/design/human-interface-guidelines/foundations/layout
    splash_sizes = [
        # iPhone SE (2020, 2022) — most compact iPhone still sold
        (750, 1334, "iphone-se"),
        # iPhone 12/13/14 Pro — most common current iPhone
        (1170, 2532, "iphone-12-pro"),
        # iPhone 14 Pro Max / 15 Pro Max — largest current iPhone
        (1290, 2796, "iphone-14-pro-max"),
        # iPad Pro 11" — common iPad for business
        (1668, 2388, "ipad-pro-11"),
    ]
    
    for width, height, name in splash_sizes:
        create_ios_splash(width, height, name)
    
    print("\n✅ All PWA assets generated successfully!")
    print("\nNext steps:")
    print("1. Update app/manifest.ts screenshots array")
    print("2. Add apple-touch-startup-image links to app/layout.tsx")
    print("3. Test install flow on Chrome Android and Safari iOS")

if __name__ == "__main__":
    main()

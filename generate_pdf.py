#!/usr/bin/env python3
"""
Dhappa AI Proctoring Suite - PDF Generator
Creates a beautiful PDF study guide using reportlab.
"""

import sys
import os

try:
    from reportlab.lib.pagesizes import letter
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib import colors
    from reportlab.lib.units import inch
except ImportError:
    print("ReportLab library is not installed.")
    print("Please install it by running: pip install reportlab")
    print("Then run this script again: python3 generate_pdf.py")
    sys.exit(1)

def create_guide_pdf(filename="Dhappa_AI_Proctoring_Guide.pdf"):
    # Target document setup
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        rightMargin=54, leftMargin=54, topMargin=54, bottomMargin=54
    )

    # Styles
    styles = getSampleStyleSheet()
    
    # Custom Palette
    c_primary = colors.HexColor("#4f46e5")    # Indigo
    c_secondary = colors.HexColor("#0f172a")  # Deep Slate
    c_accent = colors.HexColor("#0d9488")     # Teal
    c_text = colors.HexColor("#334155")       # Charcoal
    c_bg_code = colors.HexColor("#f1f5f9")    # Light slate
    
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=24,
        leading=30,
        textColor=c_secondary,
        alignment=0,
        spaceAfter=15
    )
    
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=14,
        textColor=c_primary,
        alignment=0,
        spaceAfter=30
    )

    h1_style = ParagraphStyle(
        'H1',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=15,
        leading=18,
        textColor=c_primary,
        spaceBefore=15,
        spaceAfter=10,
        keepWithNext=True
    )
    
    h2_style = ParagraphStyle(
        'H2',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=14,
        textColor=c_secondary,
        spaceBefore=12,
        spaceAfter=6,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body',
        parent=styles['BodyText'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=c_text,
        spaceAfter=8
    )

    bullet_style = ParagraphStyle(
        'Bullet',
        parent=body_style,
        leftIndent=15,
        firstLineIndent=-10,
        spaceAfter=4
    )

    code_style = ParagraphStyle(
        'Code',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#0f172a"),
        backColor=c_bg_code,
        borderColor=colors.HexColor("#e2e8f0"),
        borderWidth=1,
        borderPadding=8,
        spaceBefore=8,
        spaceAfter=10
    )

    story = []

    # --- COVER PAGE / HEADER ---
    story.append(Paragraph("DHAPPA PROCTORING SUITE", title_style))
    story.append(Paragraph("TECHNICAL ARCHITECTURE & INTERVIEW PREPARATION GUIDE", subtitle_style))
    story.append(Spacer(1, 10))

    # --- SECTION 1: OVERVIEW ---
    story.append(Paragraph("1. Executive Summary", h1_style))
    story.append(Paragraph(
        "<b>Dhappa</b> is a lightweight, real-time AI-powered cheating detection application designed specifically for online technical interviews. "
        "The software operates entirely on the client side, using the candidate's web camera and microphone feed to monitor behavior patterns "
        "without sacrificing user privacy or incurring server costs.",
        body_style
    ))
    story.append(Paragraph(
        "<b>Core Architectural Principles:</b>",
        body_style
    ))
    story.append(Paragraph("&bull; <b>Zero Server Overhead:</b> By deploying ML models directly in the browser via WebAssembly (WASM), the application eliminates video processing server costs.", bullet_style))
    story.append(Paragraph("&bull; <b>Privacy-Preserving Design:</b> Since all video and audio streams are processed locally and discarded immediately, no sensitive biometric or environmental data is ever sent over the network.", bullet_style))
    story.append(Paragraph("&bull; <b>Self-Calibration:</b> Ratios for gaze offsets and head positions are computed dynamically against a 3-second calibrated baseline, eliminating false positives caused by unique camera positions, user heights, or postures.", bullet_style))
    story.append(Spacer(1, 15))

    # --- SECTION 2: TECH STACK ---
    story.append(Paragraph("2. Technology Stack", h1_style))
    story.append(Paragraph(
        "The application utilizes standard, modern browser APIs alongside client-side machine learning libraries served via CDNs:",
        body_style
    ))
    
    # Table data
    data = [
        ["Layer", "Technology Used", "Role in Dhappa"],
        ["Inference Hub", "MediaPipe Tasks Vision WASM", "Runs FaceLandmarker model in a Web Worker to extract 478 3D landmarks."],
        ["Object Scanner", "TensorFlow.js (COCO-SSD Lite)", "Runs object detection periodically to flag forbidden items (cell phones, books) and count people."],
        ["Acoustic Core", "Web Audio API (AnalyserNode)", "Measures microphone volume RMS in real-time to track speaking spikes."],
        ["Lockdown Shield", "Page Visibility & Fullscreen APIs", "Detects when the candidate switches browser tabs, defocuses window, or exits fullscreen."],
        ["Aesthetics", "Vanilla CSS3 (Glassmorphism)", "Renders the slate-dark UI dashboard, suspicion dials, indicators, and animations."]
    ]
    
    t = Table(data, colWidths=[1.1*inch, 1.9*inch, 3.8*inch])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_primary),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,0), 9.5),
        ('BOTTOMPADDING', (0,0), (-1,0), 6),
        ('TOPPADDING', (0,0), (-1,0), 6),
        
        ('BACKGROUND', (0,1), (-1,-1), colors.HexColor("#f8fafc")),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
        ('FONTNAME', (0,1), (-1,-1), 'Helvetica'),
        ('FONTSIZE', (0,1), (-1,-1), 8.5),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,1), (-1,-1), 6),
        ('TOPPADDING', (0,1), (-1,-1), 6),
    ]))
    story.append(t)
    story.append(Spacer(1, 15))

    story.append(PageBreak()) # Clean page split

    # --- SECTION 3: CORE METHODOLOGIES ---
    story.append(Paragraph("3. Core Detection Algorithms", h1_style))
    
    story.append(Paragraph("A. Head Pose Estimation (Yaw & Pitch)", h2_style))
    story.append(Paragraph(
        "Instead of running heavy perspective-n-point projection algorithms, the system estimates head orientation using 3D landmark distance ratios relative to calibrated baselines.",
        body_style
    ))
    story.append(Paragraph(
        "<b>Yaw (Horizontal rotation):</b> Calculates the distance from the nose tip to the left face boundary versus the distance to the right face boundary.<br/>"
        "<i>Formula:</i> <b>Yaw Ratio = Distance(Nose, Left Edge) / Distance(Nose, Right Edge)</b><br/>"
        "&bull; Nose index: 4 | Left edge index: 454 | Right edge index: 234",
        body_style
    ))
    story.append(Paragraph(
        "<b>Pitch (Vertical rotation):</b> Calculates the distance from the nose tip to the top of the forehead versus the distance to the bottom of the chin.<br/>"
        "<i>Formula:</i> <b>Pitch Ratio = Distance(Nose, Forehead) / Distance(Nose, Chin)</b><br/>"
        "&bull; Forehead index: 10 | Chin index: 152",
        body_style
    ))
    
    story.append(Paragraph("B. Iris Gaze Tracking (Eye Shifts)", h2_style))
    story.append(Paragraph(
        "To catch candidates looking at sheets next to the monitor without turning their heads, the system maps the horizontal coordinates of the iris center relative to the width of the eye corners.",
        body_style
    ))
    story.append(Paragraph(
        "<b>Gaze Offset:</b> Gaze Offset = (X_iris - X_inner_corner) / Eye_Width<br/>"
        "&bull; Left Eye corners: 133 (inner), 33 (outer) | Left Iris: 468<br/>"
        "&bull; Right Eye corners: 362 (inner), 263 (outer) | Right Iris: 473<br/>"
        "If the deviation from the baseline recorded during calibration exceeds <b>8% (0.08)</b>, it is flagged as an eye-look incident.",
        body_style
    ))
    
    story.append(Paragraph("C. Acoustic Energy Analysis (Web Audio)", h2_style))
    story.append(Paragraph(
        "Calculates the Root Mean Square (RMS) amplitude of microphone PCM samples to detect voice levels:<br/>"
        "<b>RMS = sqrt( (1 / N) * sum( (x_i - 128)^2 ) )</b><br/>"
        "<i>Keystroke Filter:</i> To bypass short clicks from typing, audio spikes must remain above the threshold for <b>2.2 consecutive seconds</b> to trigger a proctor warning.",
        body_style
    ))
    story.append(Spacer(1, 10))

    # --- SECTION 4: OPTIMIZATIONS ---
    story.append(Paragraph("4. Performance & Engineering Optimizations", h1_style))
    story.append(Paragraph(
        "To demonstrate engineering competence in an interview, explain these key optimizations:",
        body_style
    ))
    story.append(Paragraph("<b>1. Eager Model Compilation:</b> Models are initialized on window load. This prevents blocking UI execution or freezing the camera on the click of 'Start'.", bullet_style))
    story.append(Paragraph("<b>2. Throttling High-CPU Operations:</b> Face mesh drawing runs at ~30 FPS on requestAnimationFrame. Object detection (COCO-SSD), which requires heavy GPU shaders, is throttled to execute once every <b>1.2 seconds</b>.", bullet_style))
    story.append(Paragraph("<b>3. MediaPipe Monotonic Timestamps:</b> MediaPipe WASM throws an fatal error if frame timestamps do not strictly increase. We resolve this by forcing: <i>timestamp = Math.max(performance.now(), lastTimestamp + 1.0)</i>.", bullet_style))
    story.append(Spacer(1, 15))

    # --- SECTION 5: INTERVIEW Q&A ---
    story.append(Paragraph("5. Critical Interview Q&A Guide", h1_style))
    
    story.append(Paragraph("Q: 'How does the proctoring engine handle false alerts when the candidate has an angled desk setup?'", h2_style))
    story.append(Paragraph(
        "<b>A:</b> 'By utilizing a calibration state on start. We collect 3 seconds of resting face frames to save baseline ratios (baselineYaw, baselinePitch, baselineGaze). All threat metrics evaluate relative deviations from these customized baselines rather than static, absolute thresholds. This accommodates setup offsets naturally.'",
        body_style
    ))

    story.append(Paragraph("Q: 'Does a single glance away disqualify the student?'", h2_style))
    story.append(Paragraph(
        "<b>A:</b> 'No. We built a Cumulative Suspicion Index (0-100%). Minor incidents increase the gauge (e.g. 5-15%). Over time, clean behavior triggers a suspicion decay mechanism (reducing index by 1% every 3.5s). Only severe threats (holding phone) or frequent alerts push the index to 100% and suspend the session.'",
        body_style
    ))

    # Build the document
    doc.build(story)
    print(f"Success! Beautiful PDF guide saved to: {filename}")

if __name__ == "__main__":
    create_guide_pdf()

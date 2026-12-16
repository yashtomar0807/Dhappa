#!/usr/bin/env python3
"""
AegisProctor AI - Next-Gen AI Exam Security & Code Integrity Suite
Generates a PDF technical guide using ReportLab.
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
    sys.exit(1)

def create_guide_pdf(filename="AegisProctor_AI_Guide.pdf"):
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        rightMargin=54, leftMargin=54, topMargin=54, bottomMargin=54
    )

    styles = getSampleStyleSheet()
    
    c_primary = colors.HexColor("#6366f1")    # Indigo
    c_secondary = colors.HexColor("#060813")  # Slate Dark
    c_accent = colors.HexColor("#8b5cf6")     # Violet Accent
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
        spaceAfter=10
    )
    
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=14,
        textColor=c_primary,
        alignment=0,
        spaceAfter=25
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

    story = []

    # --- COVER PAGE / HEADER ---
    story.append(Paragraph("AEGISPROCTOR AI", title_style))
    story.append(Paragraph("NEXT-GEN AI EXAM SECURITY & CODE INTEGRITY SUITE — TECHNICAL ARCHITECTURE", subtitle_style))
    story.append(Spacer(1, 10))

    # --- SECTION 1: OVERVIEW ---
    story.append(Paragraph("1. Executive Summary", h1_style))
    story.append(Paragraph(
        "<b>AegisProctor AI</b> is a high-performance, client-side neural proctoring and code assessment suite. "
        "It leverages computer vision (MediaPipe 3D Mesh), object detection (TensorFlow.js COCO-SSD), and acoustic signal processing "
        "to deliver real-time security monitoring without transmitting biometric video feeds to cloud servers.",
        body_style
    ))
    story.append(Paragraph(
        "<b>Core Architectural Principles:</b>",
        body_style
    ))
    story.append(Paragraph("&bull; <b>Zero Cloud Video Streaming:</b> All inferencing runs locally in the browser via WebAssembly (WASM) & WebGL, ensuring privacy compliance (GDPR/FERPA).", bullet_style))
    story.append(Paragraph("&bull; <b>Multi-Language Assessment Sandbox:</b> Supports JavaScript, Python, C++, and Java with automated client-side test case runners.", bullet_style))
    story.append(Paragraph("&bull; <b>Keystroke & Clipboard Anti-Cheat:</b> Monitors paste velocity, character block sizes, and window focus lockdown.", bullet_style))
    story.append(Paragraph("&bull; <b>Dynamic Biometric Calibration:</b> 3-second baseline calibration adapts head pose and gaze vectors to any desk geometry.", bullet_style))
    story.append(Spacer(1, 15))

    # --- SECTION 2: TECH STACK ---
    story.append(Paragraph("2. Technology Stack", h1_style))
    
    data = [
        ["Module", "Technology Stack", "Role in AegisProctor AI"],
        ["Vision Hub", "MediaPipe FaceLandmarker WASM", "Tracks 478 3D facial landmarks for head yaw, pitch, and iris gaze radar."],
        ["Object Classifier", "TensorFlow.js (COCO-SSD Lite)", "Scans frame every 1.2s for cell phones, books, documents, and multiple candidates."],
        ["Acoustic Engine", "Web Audio API (AnalyserNode FFT)", "Processes microphone PCM data for RMS volume spikes and frequency spectrum bars."],
        ["Lockdown Guard", "Page Visibility & Fullscreen APIs", "Monitors window focus, tab switching, and fullscreen exit violations."],
        ["UI Architecture", "Vanilla CSS3 (Glassmorphism)", "Renders slate dark cyberpunk dashboard, radial gauges, and report modals."]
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

    story.append(PageBreak())

    # --- SECTION 3: KEY ALGORITHMS ---
    story.append(Paragraph("3. Core Security Algorithms", h1_style))
    
    story.append(Paragraph("A. Head Rotation & Gaze Vector Estimation", h2_style))
    story.append(Paragraph(
        "Calculates distance ratios between facial landmarks relative to calibrated baselines:<br/>"
        "&bull; <b>Yaw Ratio:</b> Distance(Nose, Left Facial Edge) / Distance(Nose, Right Facial Edge)<br/>"
        "&bull; <b>Pitch Ratio:</b> Distance(Nose, Forehead) / Distance(Nose, Chin)<br/>"
        "&bull; <b>Iris Gaze Offset:</b> (X_iris - X_inner_corner) / Eye_Width",
        body_style
    ))

    story.append(Paragraph("B. Cumulative Suspicion Index & Decay", h2_style))
    story.append(Paragraph(
        "Incidents increment suspicion gauge based on severity (Low: +5%, Medium: +15%, High: +25%). "
        "Clean behavior triggers a decay mechanism (-1% every 3.5s). Pushing index to 100% suspends the assessment.",
        body_style
    ))
    story.append(Spacer(1, 15))

    doc.build(story)
    print(f"Success! AegisProctor PDF guide generated: {filename}")

if __name__ == "__main__":
    create_guide_pdf()

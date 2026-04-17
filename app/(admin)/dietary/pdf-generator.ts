'use server'

import { jsPDF } from 'jspdf'

interface DietaryCount {
  vegan: number
  vegetarian: number
  halal: number
  kosher: number
  glutenFree: number
  lactoseIntolerant: number
}

interface DietaryItem {
  name: string
  tableNumber: number
  seatNumber: number
  dietary_requirement: string[]
  dietary_other: string | null
  primaryDietary: string
}

interface SpecialCase {
  name: string
  tableNumber: number
  seatNumber: number
  dietary_requirement: string
  dietary_other: string | null
  hasMultipleDietary: boolean
}

function drawTable(
  pdf: jsPDF,
  columns: string[],
  rows: string[][],
  startY: number,
  columnWidths?: number[]
): number {
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const marginLeft = 20
  const marginRight = 20
  const tableWidth = pageWidth - marginLeft - marginRight
  
  // Calculate column widths - default equal width or custom
  let colWidths: number[]
  if (columnWidths) {
    const totalWeight = columnWidths.reduce((a, b) => a + b, 0)
    colWidths = columnWidths.map((w) => (w / totalWeight) * tableWidth)
  } else {
    const defaultWidth = tableWidth / columns.length
    colWidths = columns.map(() => defaultWidth)
  }
  
  const lineHeight = 3.2
  const fontSize = 8

  pdf.setFontSize(fontSize)
  let yPos = startY

  // Helper function to estimate lines needed for text
  const estimateLines = (text: string, width: number): number => {
    const lines = Math.ceil(text.length / (width / (fontSize * 0.5)))
    return Math.max(1, lines)
  }

  // Draw header
  pdf.setFont('helvetica', 'bold')
  pdf.setFillColor(66, 133, 244)
  pdf.setTextColor(255, 255, 255)

  const headerRowHeight = 7
  let xPos = marginLeft
  for (let i = 0; i < colWidths.length; i++) {
    pdf.rect(xPos, yPos, colWidths[i]!, headerRowHeight, 'F')
    xPos += colWidths[i]!
  }
  
  xPos = marginLeft
  for (let i = 0; i < columns.length; i++) {
    pdf.text(columns[i]!, xPos + 2, yPos + 4, { maxWidth: colWidths[i]! - 4 })
    xPos += colWidths[i]!
  }

  yPos += headerRowHeight
  pdf.setFont('helvetica', 'normal')
  pdf.setTextColor(0, 0, 0)

  // Draw rows
  rows.forEach((row, rowIdx) => {
    // Calculate row height based on content
    let maxLines = 1
    for (let i = 0; i < row.length; i++) {
      const lines = estimateLines(row[i]!, colWidths[i]!)
      maxLines = Math.max(maxLines, lines)
    }
    
    const rowHeight = Math.max(7, lineHeight * maxLines + 2)

    // Check if we need a new page
    if (yPos + rowHeight > pageHeight - 20) {
      pdf.addPage()
      yPos = 20
    }

    // Set fill color for this row
    if (rowIdx % 2 === 0) {
      pdf.setFillColor(240, 240, 240)
    } else {
      pdf.setFillColor(255, 255, 255)
    }

    // Draw background rectangles first
    xPos = marginLeft
    for (let i = 0; i < colWidths.length; i++) {
      pdf.rect(xPos, yPos, colWidths[i]!, rowHeight, 'F')
      xPos += colWidths[i]!
    }
    
    // Then draw text on top with wrapping
    pdf.setTextColor(0, 0, 0)
    const textY = yPos + rowHeight / 2 + 1
    xPos = marginLeft
    for (let i = 0; i < row.length; i++) {
      pdf.text(row[i]!, xPos + 2, textY, { maxWidth: colWidths[i]! - 4, align: 'left' })
      xPos += colWidths[i]!
    }

    yPos += rowHeight
  })

  return yPos
}

export async function generateDietaryPDF(
  summary: {
    totalGuests: number
    dietaryCount: DietaryCount
  },
  specialCases: SpecialCase[],
  dietaryList: DietaryItem[]
) {
  try {
    const pdf = new jsPDF()
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    let yPosition = 20

    // Title
    pdf.setFontSize(24)
    pdf.setFont('helvetica', 'bold')
    pdf.setTextColor(0, 0, 0)
    pdf.text('Summer Ball Seating', pageWidth / 2, yPosition, {
      align: 'center',
    })

    // Subtitle
    yPosition += 12
    pdf.setFontSize(14)
    pdf.setFont('helvetica', 'normal')
    pdf.text('Dietary Requirements Report', pageWidth / 2, yPosition, {
      align: 'center',
    })

    yPosition += 16

    // ===== SECTION 1: SUMMARY COUNTS =====
    pdf.setFontSize(14)
    pdf.setFont('helvetica', 'bold')
    pdf.text('Summary - Total Dietary Requirements', 20, yPosition)
    yPosition += 10

    const summaryRows = [
      ['Vegan', String(summary.dietaryCount.vegan)],
      ['Vegetarian', String(summary.dietaryCount.vegetarian)],
      ['Halal', String(summary.dietaryCount.halal)],
      ['Kosher', String(summary.dietaryCount.kosher)],
      ['Gluten Free', String(summary.dietaryCount.glutenFree)],
      ['Lactose Intolerant', String(summary.dietaryCount.lactoseIntolerant)],
    ]

    yPosition = drawTable(pdf, ['Dietary Type', 'Count'], summaryRows, yPosition)
    yPosition += 16

    // Check if we need a new page
    if (yPosition > pageHeight - 60) {
      pdf.addPage()
      yPosition = 20
    }

    // ===== SECTION 2: SPECIAL CASES =====
    pdf.setFontSize(14)
    pdf.setFont('helvetica', 'bold')
    pdf.text('Special Cases (Multiple Requirements or Custom Notes)', 20, yPosition)
    yPosition += 10

    if (specialCases.length === 0) {
      pdf.setFontSize(10)
      pdf.setFont('helvetica', 'normal')
      pdf.text('No special cases found', 20, yPosition)
      yPosition += 8
    } else {
      const specialCasesRows = specialCases.map((sc) => [
        sc.name.substring(0, 25),
        String(sc.tableNumber),
        String(sc.seatNumber),
        sc.dietary_requirement.substring(0, 35),
        sc.dietary_other?.substring(0, 50) || '',
      ])

      yPosition = drawTable(
        pdf,
        ['Name', 'Table', 'Seat', 'Dietary', 'Notes'],
        specialCasesRows,
        yPosition,
        [2.5, 0.6, 0.6, 2.5, 2]
      )
      yPosition += 12
    }

    // Check if we need a new page
    if (yPosition > pageHeight - 60) {
      pdf.addPage()
      yPosition = 20
    }

    // ===== SECTION 3: COMPLETE LIST BY DIETARY TYPE =====
    pdf.setFontSize(14)
    pdf.setFont('helvetica', 'bold')
    pdf.text('All Guests with Dietary Requirements', 20, yPosition)
    yPosition += 10

    // Group by primary dietary type
    const groupedByDietary: Record<string, DietaryItem[]> = {}

    dietaryList.forEach((item) => {
      const key =
        item.primaryDietary.charAt(0).toUpperCase() +
        item.primaryDietary.slice(1).toLowerCase()
      if (!groupedByDietary[key]) {
        groupedByDietary[key] = []
      }
      groupedByDietary[key].push(item)
    })

    // Process each dietary group
    const dietaryOrder = [
      'Vegan',
      'Vegetarian',
      'Halal',
      'Kosher',
      'Gluten free',
      'Lactose intolerant',
    ]

    for (const dietaryType of dietaryOrder) {
      const items = groupedByDietary[dietaryType] || []

      if (items.length === 0) continue

      // Check if we need a new page
      if (yPosition > pageHeight - 60) {
        pdf.addPage()
        yPosition = 20
      }

      // Section heading
      pdf.setFontSize(11)
      pdf.setFont('helvetica', 'bold')
      pdf.text(`${dietaryType} (${items.length})`, 20, yPosition)
      yPosition += 8

      // Create table rows
      const tableRows = items.map((item) => [
        item.name.substring(0, 25),
        String(item.tableNumber),
        String(item.seatNumber),
        item.dietary_requirement.join(', ').substring(0, 35),
        item.dietary_other?.substring(0, 50) || '',
      ])

      yPosition = drawTable(
        pdf,
        ['Name', 'Table', 'Seat', 'Requirements', 'Notes'],
        tableRows,
        yPosition,
        [2.5, 0.6, 0.6, 2.5, 2]
      )
      yPosition += 8
    }

    // Return PDF as base64
    const pdfData = pdf.output('datauristring')
    return pdfData
  } catch (err) {
    console.error('Error generating PDF on server:', err)
    throw err
  }
}

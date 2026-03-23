import express from "express";
import { createServer as createViteServer } from "vite";
import multer from "multer";
import * as XLSX from "xlsx";
import cors from "cors";
import path from "path";
import fs from "fs";

const UPLOADS_DIR = "uploads";

async function startServer() {
  const app = express();
  const PORT = 3000;

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR);
  }

  app.use(cors());
  app.use(express.json({ limit: "50mb" }));

  const upload = multer({ dest: `${UPLOADS_DIR}/` });

  // ==============================
  // 📊 API: ANALYZE FILE
  // ==============================
app.post("/api/analyze", upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  try {
    const fileBuffer = fs.readFileSync(req.file.path);
    const workbook = XLSX.read(fileBuffer, { type: "buffer" });

    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    let rows = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: ""
    }) as any[][];

    // 🔥 Remove empty rows
    rows = rows.filter(row =>
      row.some(cell => String(cell).trim() !== "")
    );

    if (rows.length === 0) {
      return res.status(422).json({ error: "Empty file" });
    }

    // 🔥 Remove header-like rows
    rows = rows.filter(row => {
      const rowStr = row.join(" ").toLowerCase().trim();

      return !(
        rowStr.includes("name") ||
        rowStr.includes("email") ||
        rowStr.includes("phone") ||
        rowStr.includes("age") ||
        rowStr.includes("city") ||
        rowStr.includes("department") ||
        rowStr.includes("rollno")
      );
    });

    // 🔥 FINAL SMART CLASSIFICATION (NO COLUMN DEPENDENCY)
    let structuredData = rows.map(row => {
      const obj: any = {
        RollNo: "",
        Name: "",
        Email: "",
        Phone: "",
        Age: "",
        City: "",
        Department: ""
      };

      row.forEach((cell: any) => {
        let val = String(cell).trim();

        if (!val) return;

        // RollNo
        if (/^stu\d+/i.test(val)) {
          obj.RollNo = val;
        }

        // Email
        else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          obj.Email = val;
        }

        // Phone
        else if (val.replace(/\D/g, "").length >= 10) {
          obj.Phone = val;
        }

        // Age
        else if (!isNaN(Number(val)) && Number(val) > 0 && Number(val) < 120) {
          obj.Age = val;
        }

        // Department
        else if (
          ["cse", "it", "ece", "civil", "mechanical", "data science"]
            .includes(val.toLowerCase())
        ) {
          obj.Department = val;
        }

        // Name (multi-word)
        else if (/^[a-zA-Z\s]+$/.test(val) && val.split(" ").length >= 2) {
          obj.Name = val;
        }

        // City (single-word)
        else if (/^[a-zA-Z\s]+$/.test(val)) {
          obj.City = val;
        }
      });

      return obj;
    });

    // 🔥 Remove rows without RollNo
    structuredData = structuredData.filter(row =>
      row.RollNo && /^stu\d+/i.test(row.RollNo)
    );

    // 🔥 Normalize structure
    structuredData = structuredData.map(row => ({
      RollNo: row.RollNo || "",
      Name: row.Name || "",
      Email: row.Email || "",
      Phone: row.Phone || "",
      Age: row.Age || "",
      City: row.City || "",
      Department: row.Department || ""
    }));

    // 🔍 Analysis
    let blankCells = 0;
    let duplicateRows = 0;
    let extraSpaces = 0;

    const seen = new Set();

    structuredData.forEach(row => {
      const normalized = JSON.stringify(
        Object.fromEntries(
          Object.entries(row).map(([k, v]) => [
            k,
            typeof v === "string" ? v.toLowerCase() : v
          ])
        )
      );

      if (seen.has(normalized)) duplicateRows++;
      seen.add(normalized);

      Object.values(row).forEach(val => {
        if (!val) blankCells++;

        if (typeof val === "string" && val.includes("  ")) {
          extraSpaces++;
        }
      });
    });

    const preview = structuredData.slice(0, 10);

    // Clean uploaded file
    await fs.promises.unlink(req.file.path).catch(() => {});

    res.json({
      columns: ["RollNo", "Name", "Email", "Phone", "Age", "City", "Department"],
      rows: structuredData.length,
      summary: {
        blankCells,
        duplicateRows,
        extraSpaces,
        totalRows: structuredData.length
      },
      preview,
      rawData: structuredData,
      fileName: req.file.originalname
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Processing failed" });
  }
});

  // ==============================
  // 🧹 API: CLEAN DATA
  // ==============================
  app.post("/api/clean", (req, res) => {
  const { data, fileName } = req.body;

  if (!data) {
    return res.status(400).json({ error: "No data provided" });
  }

  try {
    const cleanedRows: any[] = [];
    const invalidRows: any[] = [];
    const seen = new Set();

    // 🔧 Validation helpers
    const isEmail = (val: string) =>
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);

    const isPhone = (val: string) =>
      val.replace(/\D/g, "").length >= 10;

    const isAge = (val: string) => {
      const n = parseInt(val);
      return !isNaN(n) && n > 0 && n < 120;
    };

    const isRollNo = (val: string) =>
      /^stu\d+/i.test(val);

    data.forEach((row: any) => {
      let errorList: string[] = [];

      // Clean values
      const cleaned = {
        RollNo: String(row.RollNo || "").trim(),
        Name: String(row.Name || "").trim().replace(/\s+/g, " "),
        Email: String(row.Email || "").trim(),
        Phone: String(row.Phone || "").replace(/\D/g, ""),
        Age: String(row.Age || "").trim(),
        City: String(row.City || "").trim(),
        Department: String(row.Department || "").trim()
      };

      // 🔍 Validation checks
      if (!isRollNo(cleaned.RollNo)) {
        errorList.push("Invalid RollNo");
      }

      if (!isEmail(cleaned.Email)) {
        errorList.push("Invalid Email");
      }

      if (!isPhone(cleaned.Phone)) {
        errorList.push("Invalid Phone");
      }

      if (!isAge(cleaned.Age)) {
        errorList.push("Invalid Age");
      }

      // Check empty row
      const isEmpty = Object.values(cleaned).every(v => !v);

      if (isEmpty) {
        errorList.push("Empty Row");
      }

      // Duplicate check
      const key = JSON.stringify(cleaned).toLowerCase();

      if (seen.has(key)) {
        errorList.push("Duplicate Row");
      }

      if (errorList.length > 0) {
        invalidRows.push({
          ...cleaned,
          Error_Type: errorList.join(", ")
        });
      } else {
        cleanedRows.push(cleaned);
        seen.add(key);
      }
    });

    // 📊 Create workbook
    const wb = XLSX.utils.book_new();

    // Sheet 1: Clean Data
    const wsClean = XLSX.utils.json_to_sheet(cleanedRows);
    XLSX.utils.book_append_sheet(wb, wsClean, "CleanedData");

    // Sheet 2: Invalid Rows
    const wsInvalid =
      invalidRows.length > 0
        ? XLSX.utils.json_to_sheet(invalidRows)
        : XLSX.utils.json_to_sheet([
            { Message: "No invalid rows found" }
          ]);

    XLSX.utils.book_append_sheet(wb, wsInvalid, "Invalid_Rows");

    // Generate file
    const buffer = XLSX.write(wb, {
      type: "buffer",
      bookType: "xlsx"
    });

    res.setHeader(
      "Content-Disposition",
      `attachment; filename=cleaned_${fileName || "file.xlsx"}`
    );

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    res.send(buffer);

    console.log(
      `✅ Clean: ${cleanedRows.length}, ❌ Invalid: ${invalidRows.length}`
    );

  } catch (err) {
    console.error("Cleaning Error:", err);
    res.status(500).json({ error: "Cleaning failed" });
  }
});

  // ==============================
  // 📥 DOWNLOAD ORIGINAL
  // ==============================
  app.post("/api/download", (req, res) => {
    const { data, fileName } = req.body;

    if (!data) {
      return res.status(400).json({ error: "No data provided" });
    }

    try {
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "OriginalData");

      const buf = XLSX.write(wb, {
        type: "buffer",
        bookType: "xlsx"
      });

      res.setHeader(
        "Content-Disposition",
        `attachment; filename=original_${fileName || "file.xlsx"}`
      );

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );

      res.send(buf);

    } catch (error) {
      res.status(500).json({ error: "Failed to generate file" });
    }
  });

  // ==============================
  // ⚡ VITE (DEV)
  // ==============================
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

startServer();
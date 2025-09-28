const express = require("express")
const mongoose = require("mongoose")
const multer = require("multer")
const { GridFSBucket } = require("mongodb")
require("dotenv").config()

const app = express()
app.use(express.json())
app.use(express.static(__dirname))

mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log("MongoDB Connected"))
  .catch(err => console.error("MongoDB connection error:", err))

const conn = mongoose.connection
let gfs
conn.once("open", () => {
  gfs = new GridFSBucket(conn.db, { bucketName: "videos" })
})

const dataSchema = new mongoose.Schema({
  code: String,
  type: String,
  content: String,
  filename: String,
  mimetype: String,
  expiry: Date
})
const Data = mongoose.model("Data", dataSchema)

function generateCode() {
  return Math.floor(1000 + Math.random() * 9000).toString()
}

app.post("/save-text", async (req, res) => {
  try {
    const { text } = req.body
    if (!text) return res.status(400).json({ error: "No text provided" })
    const code = generateCode()
    const expireDate = new Date(Date.now() + 48*60*60*1000)
    const newData = new Data({ code, type: "text", content: text, expiry: expireDate })
    await newData.save()
    res.json({ code })
  } catch {
    res.status(500).json({ error: "Failed to save text" })
  }
})

const upload = multer({ storage: multer.memoryStorage() })

app.post("/upload-file", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" })
    const code = generateCode()
    let expireDate
    let content
    const filename = req.file.originalname
    const mimetype = req.file.mimetype

    if (mimetype.startsWith("image/") || req.file.size < 16*1024*1024) {
      content = req.file.buffer.toString("base64")
      expireDate = new Date(Date.now() + 24*60*60*1000)
      const newData = new Data({ code, type: mimetype.startsWith("image/")?"image":"file", content, filename, mimetype, expiry: expireDate })
      await newData.save()
      res.json({ code })
    } else if (mimetype.startsWith("video/")) {
      expireDate = new Date(Date.now() + 30*60*1000)
      const uploadStream = gfs.openUploadStream(filename, { contentType: mimetype })
      uploadStream.end(req.file.buffer)
      uploadStream.on("finish", async (file) => {
        const newData = new Data({ code, type: "video", content: file._id.toString(), filename, mimetype, expiry: expireDate })
        await newData.save()
        res.json({ code })
      })
    } else {
      res.status(400).json({ error: "File too large or unsupported type" })
    }

  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Failed to upload file" })
  }
})

app.post("/get-data", async (req, res) => {
  try {
    const { code } = req.body
    const data = await Data.findOne({ code })
    if (!data) return res.status(404).json({ error: "Not found" })
    if (new Date() > data.expiry) return res.status(410).json({ error: "Expired" })
    res.json({ type: data.type, content: data.content, filename: data.filename, mimetype: data.mimetype })
  } catch {
    res.status(500).json({ error: "Failed to fetch data" })
  }
})

app.get("/download/:code", async (req, res) => {
  try {
    const data = await Data.findOne({ code: req.params.code })
    if (!data) return res.status(404).send("File not found")
    if (data.type === "video") {
      const id = new mongoose.Types.ObjectId(data.content)
      const downloadStream = gfs.openDownloadStream(id)
      res.setHeader("Content-Disposition", `attachment; filename="${data.filename}"`)
      downloadStream.pipe(res)
      downloadStream.on("error", () => res.status(404).send("Video not found"))
    } else if (data.type === "image" || data.type === "file") {
      const buffer = Buffer.from(data.content, "base64")
      res.setHeader("Content-Disposition", `attachment; filename="${data.filename}"`)
      res.send(buffer)
    } else {
      res.status(400).send("Invalid file type")
    }
  } catch {
    res.status(500).send("Download error")
  }
})

const PORT = process.env.PORT || 5000
app.listen(PORT, () => console.log(`Server running on port ${PORT}`))

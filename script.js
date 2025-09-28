async function saveText() {
  const text = document.getElementById("clipboard").value;
  document.getElementById("timer").innerText = "";
  const res = await fetch("/save-text", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({text})
  });
  const data = await res.json();
  if(data.code) document.getElementById("result").innerText = `Text saved! Code: ${data.code}`;
  else document.getElementById("result").innerText = "Error saving text.";
}

async function uploadFile() {
  const fileInput = document.getElementById("fileInput");
  const formData = new FormData();
  formData.append("file", fileInput.files[0]);

  const res = await fetch("/upload-file", { method:"POST", body:formData });
  const data = await res.json();

  const resultDiv = document.getElementById("result");
  resultDiv.innerHTML = "";

  if(data.code) {
    resultDiv.innerText = `File uploaded! Code: ${data.code}`;

    // Show download button immediately
    const a = document.createElement("a");
    a.href = `/download/${data.code}`;
    a.innerText = "⬇️ Download File";
    a.download = fileInput.files[0].name;
    a.className = "download-btn";
    resultDiv.appendChild(document.createElement("br"));
    resultDiv.appendChild(a);
  } else {
    resultDiv.innerText = "Error uploading file.";
  }
}

async function getData() {
  const code = document.getElementById("codeInput").value;
  const resultDiv = document.getElementById("result");
  resultDiv.innerHTML = "";
  document.getElementById("timer").innerText = "";

  const res = await fetch("/get-data", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({code})
  });
  const data = await res.json();
  if(data.error) { resultDiv.innerText = data.error; return; }

  if(data.type==="text") {
    document.getElementById("clipboard").value = data.content;
  } else if(data.type==="image") {
    const img = document.createElement("img");
    img.src = `data:${data.mimetype};base64,${data.content}`;
    img.width = 300;
    resultDiv.appendChild(img);

    const a = document.createElement("a");
    a.href = `/download/${code}`;
    a.innerText = "⬇️ Download Image";
    a.download = data.filename;
    a.className = "download-btn";
    resultDiv.appendChild(a);

  } else if(data.type==="video") {
    const video = document.createElement("video");
    video.src = `/download/${code}`;
    video.width = 400;
    video.controls = true;
    resultDiv.appendChild(video);

    const a = document.createElement("a");
    a.href = `/download/${code}`;
    a.innerText = "⬇️ Download Video";
    a.download = data.filename;
    a.className = "download-btn";
    resultDiv.appendChild(a);

  } else if(data.type==="file") {
    const a = document.createElement("a");
    a.href = `/download/${code}`;
    a.innerText = "⬇️ Download File";
    a.download = data.filename;
    a.className = "download-btn";
    resultDiv.appendChild(a);
  }
}

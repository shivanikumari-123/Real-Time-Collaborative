import React, { useEffect, useState, useCallback, useRef } from "react";
import Quill from "quill";
import { io } from "socket.io-client";
import "quill/dist/quill.snow.css";
// run in localhost:3000
const SAVE_INTERVAL_MS = 2000;
export default function Editor() {
  const [socket, setSocket] = useState(null);
  const [quill, setQuill] = useState(null);
  const [wordCount, setWordCount] = useState(0);
  const quillRef = useRef(null);
  const [lastSaved, setLastSaved] = useState("");
  const [theme, setTheme] = useState("light");
  const [comments, setComments] = useState([]);

  const insertPageBreak = () => {
  const index = quillRef.current.getLength(); // Inserts at end of document

  quillRef.current.insertEmbed(index, 'divider', true); // Use a custom embed
  quillRef.current.insertText(index + 1, '\n'); // Add spacing after break
};
  const removeAllPageBreaks = () => {
  const editor = quillRef.current;
  const lines = editor.getLines();

  lines.forEach(line => {
    if (line.domNode && line.domNode.tagName === "HR") {
      const index = editor.getIndex(line);
      editor.deleteText(index, 1); // Remove the <hr> embed
    }
  });
};



  useEffect(() => {
  document.body.setAttribute("data-theme", theme);
  }, [theme]);


  useEffect(() => {
    const s = io("http://localhost:3001");
    setSocket(s);
    return () => s.disconnect();
  }, []);

  useEffect(() => {
    if (socket == null || quill == null) return;
        
    socket.once("load-document", document => {
  if (quillRef.current) {
    quillRef.current.setContents(document);
    quillRef.current.enable();
  }
});


    socket.emit("get-document", "default-id");
  }, [socket, quill]);

  // useEffect(() => {
  //   if (socket == null || quill == null) return;

  //   const interval = setInterval(() => {
  //     socket.emit("save-document", quill.getContents());
  //   }, SAVE_INTERVAL_MS);

  //   return () => clearInterval(interval);
  // }, [socket, quill]);

  useEffect(() => {
  if (socket == null || quill == null) return;

  const interval = setInterval(() => {
    socket.emit("save-document", quill.getContents());

    const now = new Date().toLocaleTimeString();
    setLastSaved(now); // ✅ update timestamp
  }, SAVE_INTERVAL_MS);

  return () => clearInterval(interval);
}, [socket, quill]);

  // useEffect(() => {
  //   if (socket == null || quill == null) return;

  //   // const handler = delta => socket.emit("send-changes", delta);
  //   const handler = (delta, oldDelta, source) => {
  //   if (source !== "user") return;
  //   socket.emit("send-changes", delta);
  // };

  //   quill.on("text-change", handler);
  //   return () => quill.off("text-change", handler);
  //  }, [socket, quill]);

  useEffect(() => {
  if (socket == null || quillRef.current == null) return;

  const handler = (delta, oldDelta, source) => {
    if (source !== "user") return;
    socket.emit("send-changes", delta);

    const text = quillRef.current.getText().trim();
    const count = text === "" ? 0 : text.split(/\s+/).length;
    setWordCount(count);
  };

  quillRef.current.on("text-change", handler);
  return () => quillRef.current.off("text-change", handler);
}, [socket]);


  useEffect(() => {
    if (socket == null || quill == null) return;

    const handler = delta => quill.updateContents(delta);
    socket.on("receive-changes", handler);
    return () => socket.off("receive-changes", handler);
  }, [socket, quill]);

   useEffect(() => {
  console.log("Updated comments:", comments);
}, [comments]);

const wrapperRef = useCallback(wrapper => {
  if (wrapper == null) return;
  

  // wrapper.innerHTML = "";
  while (wrapper.firstChild) {
  wrapper.removeChild(wrapper.firstChild);
}

  const editor = document.createElement("div");
  editor.setAttribute("spellcheck", "true"); 
  wrapper.appendChild(editor);

  const Font = Quill.import("formats/font");
    Font.whitelist = ['sans-serif', 'serif', 'monospace', 'arial', 'roboto', 'comic-sans', 'courier-new', 'georgia', 'helvetica', 'lucida'
];
    Quill.register(Font, true);
    const BlockEmbed = Quill.import("blots/block/embed");

class DividerBlot extends BlockEmbed {
  static blotName = "divider";
  static tagName = "hr";
}

// Quill.register(DividerBlot);
if (!Quill.imports['formats/divider']) {
  Quill.register('formats/divider', DividerBlot);
}




  const q = new Quill(editor, {
    theme: "snow",
    modules: {
      toolbar: [
        [{ font: [] }, { size: ['small', false, 'large', 'huge'] }],  // Font & size
      ['bold', 'italic', 'underline', 'strike'],                    // Styles
      [{ color: [] }, { background: [] }],                          // Text & background color
      [{ script: 'sub' }, { script: 'super' }],                     // Sub/super script
      [{ header: [1, 2, 3, 4, 5, 6, false] }],                      // Headers
      [{ list: 'ordered' }, { list: 'bullet' }],                    // Lists
      [{ indent: '-1' }, { indent: '+1' }],                         // Indentation
      [{ direction: 'rtl' }],                                       // Right-to-left text
      [{ align: [] }],                                              // Text align
      ['link', 'image', 'video', 'code-block'],                     // Media + code
      ['clean']                                                     // Clear formatting

      ]
    }
  });

  q.disable();
  q.setText("Loading...");
  setQuill(q);
  quillRef.current = q;
}, []);

const addComment = () => {
  if (!quillRef.current || !quillRef.current.getSelection) return;
  const selection = quillRef.current.getSelection();
  if (!selection || selection.length === 0){ alert("Please select some text to comment on.");
     return;
  }

  const newComment = {
    id: Date.now(),
    text: "Suggested edit",
    index: selection.index,
    length: selection.length,
    author: "Shivani",
    timestamp: new Date().toISOString(),
    resolved: false
  };

  setComments(prev => [...prev, newComment]);

  quillRef.current.formatText(selection.index, selection.length, {
    background: "#ffeb99" // subtle highlight
  });
};

const handleDownload = () => {
  if (!quillRef.current) return;

  const delta = quillRef.current.getContents();
  const blob = new Blob([JSON.stringify(delta)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "document.json";
  a.click();
  URL.revokeObjectURL(url);
};

return (
  
  <div className="editor-wrapper">
  <div className="margin-guides">
    <span className="top-margin-guide"></span>
    <span className="bottom-margin-guide"></span>
  </div>
    <input
      type="text"
      className="document-title"
      value={"Untitled Document"}
      onChange={() => {}}
      
    />
    <div className="control-row">

    <button onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
  Switch to {theme === "light" ? "🌙 Dark" : "🌞 Light"} Mode
</button>

<button onClick={handleDownload}>💾 Save Locally</button>

<button onClick={() => addComment()}>
  💬 Add Comment
</button>
 <button onClick={insertPageBreak}>
  ➖ Insert Page Break
</button>

 <button onClick={removeAllPageBreaks}>
  🗑 Remove Page Breaks
</button>
    </div>

   <div className="editor">
      <div ref={wrapperRef}></div> {/* Mount Quill inside here */}
    </div>

     <div className="comment-sidebar">
  {comments.map(comment => (
    <div key={comment.id} className="comment-item">
      <p>{comment.text}</p>
      <span>{comment.author} • {new Date(comment.timestamp).toLocaleTimeString()}</span>
    </div>
  ))}
</div> 
    <div className="comment-panel">
  <h4>Comments</h4>
  {comments.map(comment => (
    <div
      key={comment.id}
      className="comment-item"
      onClick={() => {
        // quillRef.current.setSelection(comment.index, comment.length, "silent");
        // quillRef.current.scrollIntoView({ behavior: "smooth" }); // ✅ Add this here
        const editor = quillRef.current;
  if (!editor) return;

  editor.setSelection(comment.index, comment.length, "silent");

  const bounds = editor.getBounds(comment.index, comment.length);
  editor.container.parentNode.scrollTo({
    top: bounds.top - 100, // Add some offset
    behavior: "smooth"
  });

  
       }}
    >
      <strong>{comment.author}</strong> says:
      <p>{comment.text}</p>
      <small>{new Date(comment.timestamp).toLocaleTimeString()}</small>
    </div>
  ))}
</div> 



    <div className="status-bar">
      <span>{wordCount} words</span>
      {/* <span>Last saved: Just now</span> */}
      <span>Last saved: {lastSaved || "Just now"}</span>

    </div>
  </div>
);
}
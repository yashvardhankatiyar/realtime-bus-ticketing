import { useEffect, useState } from "react";
import axios from "axios";

function App() {
  const [msg, setMsg] = useState("");

  useEffect(() => {
    axios.get("http://localhost:4000/").then((res) => setMsg(res.data.message));
  }, []);

  return (
    <div>
      <h1>Frontend is working 🎉</h1>
      <p>Backend says: {msg}</p>
    </div>
  );
}

export default App;

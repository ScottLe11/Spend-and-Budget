import { useState, useEffect } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
// import { RechartsDevtools } from '@recharts/devtools';

const API_BASE = "http://127.0.0.1:8000";

function convertCents(cents){
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency:"USD",
    }).format((cents ?? 0) / 100);
}

function PieChartWithPaddingAngle({ isAnimationActive = true, transactions }) {
  const data = Object.values(
    transactions.reduce((acc, tx) => {
      const key = tx.category || "uncategorized"
      if (!acc[key]){
        acc[key] = {category: key, cents: 0}

      }

      acc[key].cents += tx.cost ?? 0;
      return acc;

    }, {})


  ).map((item) => ({
    name: item.category,
    value: Number((item.cents / 100).toFixed(2))  ,
  }));

  
  
  return (
    <PieChart style={{ width: '100%', maxWidth: '500px', maxHeight: '80vh', aspectRatio: 1 }} responsive>
      <Pie
        data={data}
        innerRadius= "60%"
        outerRadius="70%"
        // Corner radius is the rounded edge of each pie slice
        cornerRadius="50%"
        // padding angle is the gap between each pie slice
        paddingAngle={5}
        dataKey="value"
        isAnimationActive={isAnimationActive}
        nameKey={"name"}
        // label={({name, value}) => `${name}: ${value}`}
        label={({ name, value }) => `$${value}`}
      />
      <Tooltip
  formatter={(value, name) => [`$${Number(value).toFixed(2)}`, name]}
/>
<Legend />
      {/* <RechartsDevtools /> */}
    </PieChart>
  );
}

function App() {
  const [count, setCount] = useState(0)
  
  // three modes
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  
  async function loadTransactions(){
    setLoading(true);
    setError("");

    try{
      const resp = await fetch(`${API_BASE}/transactions`);
      if (!resp.ok){
        throw new Error(`Failed to load transactions`);   
      }

      const data = await resp.json();
      setTransactions(data);
    }
    catch (err){
      setError(err.message);
    }
    finally{
      setLoading(false);
    }

  }

  useEffect(() => {
    loadTransactions();
  }, []);


  const [selectedFile, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [importMessage, setImportMessage] = useState("");

  async function importCSV(e){
    e.preventDefault();
    if (!selectedFile){
      
      setError("error uploading the csv")
      return;
    }

    setUploading(true)
    setError("")
    //setImportMessage("csv successfully uploaded")
    setImportMessage("")


    try{
      const formData = new FormData();
      formData.append("file", selectedFile);
      
      const resp = await fetch(`${API_BASE}/transactions/import`, {
        method: "POST",
        body: formData,

      });

      if (!resp.ok){
        //setError("Importing failed")
        throw new Error("Importing failed here");
      }

      const res = await resp.json();
      if (typeof res === "object" && res != null){
        setImportMessage(JSON.stringify(res));

      }
      else{
        setImportMessage("Something else imported")
      }

      setFile(null);
      e.target.reset();

      await loadTransactions();
    }

    catch (err){
      setError(err.message);
    }
    finally{
      setUploading(false);
    }
  }


  if (loading){
    return <> Loading content...</>
  }
  
  return(
    <main>

      <form onSubmit={importCSV}>
        <input 
        type="file"
        accept=".csv, text/csv"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <button type="submit" disabled={uploading == true || !selectedFile}>
        {uploading ? "importing": "Click to import"}  
         </button>  

      </form>

      {importMessage && <p>{importMessage}</p>}


      <h1>Spendings:</h1>

      {transactions.length === 0 ? (
        <p>No transactions yet.</p>
      ) : (
        <>
      <table>
        <tbody>
          {transactions.map((tx) => (
            <tr key={tx.id}>
              <td>{tx.merchant}</td>
              <td>{convertCents(tx.cost)}</td>
            </tr>
          ))}
          
          
        </tbody>
      </table>
      <PieChartWithPaddingAngle transactions={transactions}/>
      </>
      )}
    </main>

  );
  
  
  // return (
  //   <>
  //     <section id="center">
  //       <div className="hero">
  //         <img src={heroImg} className="base" width="170" height="179" alt="" />
  //         <img src={reactLogo} className="framework" alt="React logo" />
  //         <img src={viteLogo} className="vite" alt="Vite logo" />
  //       </div>
  //       <div>
  //         <h1>Get started</h1>
  //         <p>
  //           Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
  //         </p>
  //       </div>
  //       <button
  //         type="button"
  //         className="counter"
  //         onClick={() => setCount((count) => count + 1)}
  //       >
  //         Count is {count}
  //       </button>
  //     </section>

  //     <div className="ticks"></div>

  //     <section id="next-steps">
  //       <div id="docs">
  //         <svg className="icon" role="presentation" aria-hidden="true">
  //           <use href="/icons.svg#documentation-icon"></use>
  //         </svg>
  //         <h2>Documentation</h2>
  //         <p>Your questions, answered</p>
  //         <ul>
  //           <li>
  //             <a href="https://vite.dev/" target="_blank">
  //               <img className="logo" src={viteLogo} alt="" />
  //               Explore Vite
  //             </a>
  //           </li>
  //           <li>
  //             <a href="https://react.dev/" target="_blank">
  //               <img className="button-icon" src={reactLogo} alt="" />
  //               Learn more
  //             </a>
  //           </li>
  //         </ul>
  //       </div>
  //       <div id="social">
  //         <svg className="icon" role="presentation" aria-hidden="true">
  //           <use href="/icons.svg#social-icon"></use>
  //         </svg>
  //         <h2>Connect with us</h2>
  //         <p>Join the Vite community</p>
  //         <ul>
  //           <li>
  //             <a href="https://github.com/vitejs/vite" target="_blank">
  //               <svg
  //                 className="button-icon"
  //                 role="presentation"
  //                 aria-hidden="true"
  //               >
  //                 <use href="/icons.svg#github-icon"></use>
  //               </svg>
  //               GitHub
  //             </a>
  //           </li>
  //           <li>
  //             <a href="https://chat.vite.dev/" target="_blank">
  //               <svg
  //                 className="button-icon"
  //                 role="presentation"
  //                 aria-hidden="true"
  //               >
  //                 <use href="/icons.svg#discord-icon"></use>
  //               </svg>
  //               Discord
  //             </a>
  //           </li>
  //           <li>
  //             <a href="https://x.com/vite_js" target="_blank">
  //               <svg
  //                 className="button-icon"
  //                 role="presentation"
  //                 aria-hidden="true"
  //               >
  //                 <use href="/icons.svg#x-icon"></use>
  //               </svg>
  //               X.com
  //             </a>
  //           </li>
  //           <li>
  //             <a href="https://bsky.app/profile/vite.dev" target="_blank">
  //               <svg
  //                 className="button-icon"
  //                 role="presentation"
  //                 aria-hidden="true"
  //               >
  //                 <use href="/icons.svg#bluesky-icon"></use>
  //               </svg>
  //               Bluesky
  //             </a>
  //           </li>
  //         </ul>
  //       </div>
  //     </section>

  //     <div className="ticks"></div>
  //     <section id="spacer"></section>
  //   </>
  // )
}

export {App , PieChartWithPaddingAngle} 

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
  const Color = ['#3b82f6', '#10b981', '#ec4899', '#f97316']
  
  const data = Object.values(
    transactions.reduce((acc, tx) => {
      const key = tx.category || "uncategorized"
      if (key === "uncategorized"){
        return acc;
      }
      if (!acc[key]){
        acc[key] = {category: key, cents: 0}

      }

      acc[key].cents += tx.cost ?? 0;
      return acc;

    }, {})


  ).map((item, index) => ({
    name: item.category,
    value: Number((item.cents / 100).toFixed(2)) ,
    fill: Color[ index % Color.length],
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
  
  async function loadTransactions(e){
    e.preventDefault();

    
    setLoading(true);
    setError("");

    const start_date = document.getElementById("start-date").value
    const end_date =  document.getElementById("end-date").value

    try{
      const resp = await fetch(`${API_BASE}/transactions/${start_date}_${end_date}`);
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

  // useEffect(() => {
  //   loadTransactions();
  // }, []);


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

      // await loadTransactions();
    }

    catch (err){
      setError(err.message);
    }
    finally{
      setUploading(false);
    }
  }


  if (loading){
    return <main> <p>Select date range you want to view</p>
    <form onSubmit={loadTransactions}>
    <input type="date" id="start-date" min="2024-01-01" max="2026-12-31" required/>
      <input type="date" id="end-date" min="2024-01-01" max="2026-12-31" required/>
      <button
      type="submit"
      >Submit dates</button>
    </form>
    </main>
  }
  
  return(
    <main>
      <p>View transactions between the following dates</p>
      <form onSubmit={loadTransactions}>
    <input type="date" id="start-date" min="2024-01-01" max="2026-12-31" required/>
      <input type="date" id="end-date" min="2024-01-01" max="2026-12-31" required/>
      <button
      type="submit"
       

      >Submit dates</button>
    </form>
      <form onSubmit={importCSV} id="import_form">
        <input
        id="import_btn" 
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
              <td>{tx.purchased_on}</td>
              <td>{tx.category}</td>
            </tr>
          ))}
          
          
        </tbody>
      </table>
      <PieChartWithPaddingAngle transactions={transactions}/>
      </>
      )}
    </main>

  );
}

export {App , PieChartWithPaddingAngle} 

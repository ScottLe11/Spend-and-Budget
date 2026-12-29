import { useState, useEffect } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
// import { RechartsDevtools } from '@recharts/devtools';

import {AuthProvider, useAuth} from "./context/auth"

const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
// function AuthContent(){
//   const 
// }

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

function AuthScreen(){
  const {login, register} = useAuth();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e){
    e.preventDefault()
    setError("")
    setSubmitting(true)

    try{
      if (mode == "login"){
        await login(email, password)

      }
      else{
        await register(email, password)
      }
    }
    catch (err){
      setError(err.message || "Auth failed")
    }
    finally{
      setSubmitting(false)
    }
  }

  return (
    <main>
      <h3> 
        {mode == "login" ? "Sign in": "Create account"}
      </h3>  
        <form onSubmit={handleSubmit}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (min 5 chars)"
          minLength={5}
          required
        />

        
        <button
          type="submit"
          disabled={submitting}
        >
          {submitting ?  "Please wait, loading": mode == "login"? "Login" : "Register"}

        </button>
        </form>

        <button 
          type="button"
          onClick={() => {
            setError("");
            setMode( (m) => (m == "login" ? "register": "login"));
          }
          }
          >
            {mode == "login" ? "Need an account?" : "Already have account? "}
        </button>
      
      
    </main>
  )
}

function Dashboard() {
  //const [count, setCount] = useState(0);
  const { user, logout, checkAuth } = useAuth();

  const [startDate, setStartDate] = useState("2026-01-01")
  const [endDate, setEndDate] = useState("2026-12-31")

  
  // three possible screens of Dashboard
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  // useStates for importing file 
  const [selectedFile, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [importMessage, setImportMessage] = useState("");
  
  async function loadTransactions(e){
    e.preventDefault();

    
    setLoading(true);
    setError("");

    //const start_date = document.getElementById("start-date").value
    //const end_date =  document.getElementById("end-date").value

    
    try{
      const resp = await fetch(`${API_BASE}/transactions/${startDate}_${endDate}`,
        {
          //method:"GET",
          //header:{"Content-Type": "applications/json"},
          credentials: "include",

        }
      );
      if (resp.status == 401){
        await checkAuth()
        return;
      }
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
        credentials: "include",

      });
      if (resp.status == 401){
        await checkAuth()
        return;
      }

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

  async function handleLogout(){
    setTransactions([]);
    await logout();
  }
  
  
  return(
    <main>
      <header>
        <p>signed in as {user.email}</p>
        <button type="button" onClick={handleLogout}>
          Logout</button>
      </header>

      <p>View transactions between the following dates</p>
      <form onSubmit={loadTransactions}>
      <input
        type="date"
        //id="start-date"
        value = {startDate}
        onChange= {(e) => setStartDate(e.target.value)}
        min="2024-01-01"
        max="2026-12-31"
        required/>
      <input
        type="date"
        //id="start-date"
        value = {endDate}
        onChange= {(e) => setEndDate(e.target.value)}
        min="2024-01-01"
        max="2026-12-31"
        required/>
        {error && <p role = "alert">{error}</p>}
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


function AppContent(){
  const {user, loading} = useAuth();
  if (loading){
    return <p>Checking Session</p>
  }
  return user ? <Dashboard/> : <AuthScreen/>
}


export default function App(){
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export {App , PieChartWithPaddingAngle} 

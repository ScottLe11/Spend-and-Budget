import { createContext, useCallback , useContext, useEffect, useState} from 'react'

const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
const AuthContext = createContext(null)

export function AuthProvider({children}) {
const [user, setUser] = useState(null);
const [loading, setLoading] = useState(true);

const checkAuth = useCallback(async () => {
    setLoading(true);

    try{
        const res = await fetch(`${API_BASE}/auth/me`,
            {
            method:"GET",
            credentials: "include",
            }
        );

        if (res.ok){
            const data = await res.json()
            setUser(data)
        }
        else{
            setUser(null)
        }

    }
    catch{
        setUser(null)
    }
    finally{
        setLoading(false)
    }

}, []);

useEffect(() => {
    checkAuth();
}
,[checkAuth]
);

async function submitAuth(endpoint, email, password){
    const res = await fetch(`${API_BASE}/auth/${endpoint}`, {
        method:"POST",
        headers:{"Content-Type": "application/json"},
        credentials:"include",
        body:JSON.stringify({email, password})

    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok){
        throw new Error(data.detail || `Failed to  ${endpoint}`);
    }

    setUser(data);
    return data;



}

const login = (email ,password) => submitAuth("login", email, password)
const register = (email, password) => submitAuth("register", email, password)

async function logout(){
    try{
        await fetch(`${API_BASE}/auth/logout`, {
            method:"POST",
            credentials:"include",
        });
    }
    finally{
        setUser(null);
    }
}

return (
    <AuthContext.Provider value= {{user, loading, login, register, logout, checkAuth}}>
        {children}
    </AuthContext.Provider>

);
}

export function useAuth(){
    const ctx = useContext(AuthContext);
    if (!ctx){
        throw new Error("useAuth must be used in AuthProvider")
    }
    return ctx;
}
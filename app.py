from contextlib import asynccontextmanager
from datetime import date
import sqlite3

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from auth import get_current_user, get_db, router
from db import get_connection, init_db
from ingest import ingest_csv_stream, make_cost_cents, make_tx_hash

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

# DB_PATH = Path("budget.db")
app = FastAPI(title="Spend and Budget API", lifespan=lifespan)
app.include_router(router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "https://spend-and-budget.scottle.workers.dev"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# using BaseModel to create transaction structure for API
# helps validate the types and allow for easy responses by API
class TransactionOut(BaseModel):
    id:int
    category:str
    merchant:str
    cost:str # -> will need to change this from str to int with make_cent func
    purchased_on:str
    tx_hash: str



@app.get("/health")
def health() -> dict[str, str]:
    return {"status" : "ok"}


@app.get("/transactions")
def transactions():
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT id, merchant, category, cost, purchased_on, tx_hash
            FROM transactions
            ORDER BY purchased_on DESC, id DESC
            """

        ).fetchall()

    finally:
        conn.close()

    return [dict(row) for row in rows]
    #return conn

@app.get("/transactions/{start_date}_{end_date}")
def get_transactions_range(start_date: date, end_date: date):
    if start_date > end_date:
        raise HTTPException(status_code=400, detail="Invalid range")

    conn = get_connection()

    try:
        rows = conn.execute(
            """
            SELECT id, merchant, category, cost, purchased_on, tx_hash
            From transactions
            
            WHERE purchased_on BETWEEN ? AND ?
            ORDER BY purchased_on DESC, id DESC
            """
            ,
            (start_date, end_date)
        ).fetchall()

    finally:
        conn.close()

    return [dict(row) for row in rows]



@app.get("/transactions/{id}")
def get_transaction(id: int):
    conn = get_connection()
    try:
        row = conn.execute(
            """
            SELECT merchant, cost
            FROM transactions
            WHERE id = ?
            """,

            (id, )

        ).fetchone()
    finally:
        conn.close()
    print("worked", flush=True)
    print(row)
    if not row:
        raise HTTPException(status_code=404, detail="transaction not found")

    return dict(row)

@app.post("/transactions/import")
async def import_transactions(
    file: UploadFile = File(...),
    db: sqlite3.Connection = Depends(get_db),
    curr_user: dict = Depends(get_current_user)
    ):
    csv_raw_bytes = await file.read()
    if not csv_raw_bytes:
        raise HTTPException(400, detail="Upload of file failed")

    try:
        csv_file = csv_raw_bytes.decode("utf-8")

    except:
        raise HTTPException(400, detail="decoding of raw bytes failed")

    # conn = get_connection()
    
    return ingest_csv_stream(csv_file, db, curr_user["id"])

    


@app.post("/transactions/")
def add_transaction(
    transaction: TransactionOut,
    db: sqlite3.Connection = Depends(get_db),
    curr_user: dict = Depends(get_current_user)
    
    ):
    
    date = transaction.purchased_on
    seller = transaction.merchant
    cost = make_cost_cents(transaction.cost)
    

    tx_hash = make_tx_hash(curr_user["id"], date, seller, cost)

    db.execute(
        """
        INSERT INTO transactions (user_id, category, merchant, cost, purchased_on, tx_hash)    
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (curr_user["id"], transaction.category, seller, 
            cost, date, tx_hash)

    )
    db.commit()
    # new_transaction = {"id": }
    #return {transaction.id, transaction.merchant, transaction.category, cost, transaction.purchased_on, tx_hash}


@app.delete("/transactions/{id}")
def delete_transaction(id: int):
    conn = get_connection()
    try:
        cursor = conn.execute(
            """
            DELETE from transactions
            WHERE id = ?

            """,
            (id, )

        )
        conn.commit()

    finally:
        conn.close()

    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"deleted": True, "id": id}
    pass

@app.get('/summary/total_month')
def get_total_month():
    conn = get_connection()

    try:
        sum = conn.execute(
            """
            SELECT SUM(cost)
            FROM transactions
            WHERE "2026-09-01" <= purchased_on AND purchased_on <= "2026-09-30" and id != 1
            """

        ).fetchone()
    finally:
        conn.close()
    total = sum[0] if sum else 0
    return {"sum": total}

@app.get("/summary/total_per_month")
def get_total_per_month():
    conn = get_connection()
    totals = []

    
    try:
        for month in range(1, 13):
            start_date = f"2026-{month:02d}-01"
            end_date = f"2026-{month:02d}-31"
            sum = conn.execute(
                """
                SELECT SUM(cost)
                FROM transactions
                WHERE ? <= purchased_on AND purchased_on <= ? and category != "uncategorized"
                """,
                (start_date, end_date)
            
            ).fetchone()
            total = sum[0] if sum[0] else 0
            totals.append(total)


    finally:
        conn.close()
    return {"totals": totals}

    
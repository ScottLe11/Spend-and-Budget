import csv
import hashlib
from decimal import Decimal
from datetime import datetime
import sqlite3


def make_tx_hash(date: str, seller:str , cost:str):
    payload = f"{date}|{seller}|{cost}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()
    pass


def main():
    with (open("Chase_sample.csv", mode= 'r', newline="", encoding="utf-8") as file,
        sqlite3.connect("budget.db") as conn):
        reader = csv.DictReader(file) 
        insert_count = 0
        skipped_count = 0

        for row in reader:
            merchant =  row["Description"]
            transaction_date =  datetime.strptime(row["Transaction Date"].strip(), "%m/%d/%Y").date().isoformat() #row["Transaction Date"]
            category = row["Category"] or "uncategorized"
            cost = row["Amount"].replace(",", "").strip('-')
            
            cost = int((Decimal(cost) * 100).to_integral_value())
            tx_hash = make_tx_hash(transaction_date, merchant, cost) 
            print(f"Description: {merchant}, Cost: {cost}")

            cursor = conn.execute(
                """
                INSERT or IGNORE INTO transactions
                    (category, merchant, cost, purchased_on, tx_hash)
                VALUES(?, ?, ?, ?, ?)
                
                """,

                (category, merchant, cost, transaction_date, tx_hash),

            )
            if cursor.rowcount == 1:
                insert_count += 1
            else:
                skipped_count += 1

        print(f"successful inserts: {insert_count}. skips: {skipped_count}")    


if __name__ == "__main__":
    main()  
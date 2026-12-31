# Roadmap

What was agreed for later versions. Each publication on Netlify costs credits, so changes go out in groups.

## Next publication

- **Recognize a repayment by any of the names of a person.** Today `possibleRepayments` compares the name in the loan only with the name that the bank reports. If the owner renamed the counterparty and the loan was saved with that name, the app does not ask.
  - Compare with the bank's name and with the owner's name.
  - Ask with the owner's name.
  - Add a "No es un pago" button, so the question does not come back.
- **Say when a bank goes silent.** If an account that usually reports transactions has sent nothing for several days, show it. A notice that stops arriving is otherwise only found by chance.
- **Split an expense.** The owner pays for everyone: their part stays as the expense, and what each person owes goes to Loans.
- **Notice when a subscription is paid from another account.** Today a charge is matched only by the name of the business, and the stored account never changes.
  - Same name, other account: ask whether to update "Se paga con".
  - Other name: when a subscription is late and a similar charge arrives from another account around the expected day, ask whether it is the same one, and keep both names.

## Later

- Budgets by category.
- Categories and rules screen.
- Savings goals: set money aside for a trip or a purchase, taken out of what is left to spend. A goal can be a whole account or part of one.

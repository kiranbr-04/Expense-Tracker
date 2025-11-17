/* ---------------------------------------------------------
   EXPENSE TRACKER MAIN VARIABLES
------------------------------------------------------------*/

const categoryEl = document.getElementById('category');
const typeEl = document.getElementById('type');
const amountEl = document.getElementById('amount');
const dateEl = document.getElementById('date');
const expenseTable = document.getElementById('expenseTable');
const totalEl = document.getElementById('total');
const highestEl = document.getElementById('highest');
const chartCtx = document.getElementById('expenseChart');
const monthSelect = document.getElementById('monthSelect');
const addBtn = document.getElementById('addExpense');
const daySelect = document.getElementById('daySelect');
const viewToggle = document.getElementById('viewToggle');
const filterPanel = document.getElementById('filterPanel');
const resetPageBtn = document.getElementById('resetPage');

let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
let archives = JSON.parse(localStorage.getItem('archives')) || {};
let lastSavedMonth = localStorage.getItem('lastSavedMonth') || '';
let editIndex = null;
let chart;

let interactingInside = false;

/* ---------------------------------------------------------
   LOCAL STORAGE SAVE
------------------------------------------------------------*/
function saveData() {
  localStorage.setItem('expenses', JSON.stringify(expenses));
  localStorage.setItem('archives', JSON.stringify(archives));
}

/* ---------------------------------------------------------
   DATE HELPERS
------------------------------------------------------------*/
function getMonthKeyFromDate(dateStr) {
  const date = new Date(dateStr);
  const month = date.toLocaleString('default', { month: 'long' });
  const year = date.getFullYear();
  return `${month}-${year}`;
}

function getMonthKey(date = new Date()) {
  const month = date.toLocaleString('default', { month: 'long' });
  const year = date.getFullYear();
  return `${month}-${year}`;
}

function autoArchiveMonth() {
  const currentMonth = getMonthKey();
  if (lastSavedMonth && lastSavedMonth !== currentMonth) {
    if (expenses.length > 0) {
      archives[lastSavedMonth] = expenses;
      expenses = [];
      saveData();
      alert(`Expenses auto-saved for ${lastSavedMonth}!`);
    }
  }
  lastSavedMonth = currentMonth;
  localStorage.setItem('lastSavedMonth', lastSavedMonth);
}

function formatDate(inputDate) {
  const [year, month, day] = inputDate.split('-');
  return `${day}-${month}-${year}`;
}

function getCurrentTime() {
  const now = new Date();
  let hours = now.getHours();
  const minutes = now.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${ampm}`;
}

/* ---------------------------------------------------------
   INPUT RESET
------------------------------------------------------------*/
function clearInputs() {
  categoryEl.value = 'Food';
  typeEl.value = '';
  amountEl.value = '';
  dateEl.value = '';
}

/* ---------------------------------------------------------
   ADD EXPENSE BUTTON
------------------------------------------------------------*/
addBtn.addEventListener('click', () => {
  const category = categoryEl.value;
  const type = typeEl.value.trim() || '—';
  const amount = parseFloat(amountEl.value);
  const date = dateEl.value;

  if (!category || !amount || !date || isNaN(amount)) {
    alert('Please fill category, amount, and date! Amount must be a number.');
    return;
  }

  const formattedDate = formatDate(date);
  const time = getCurrentTime();
  const expense = { category, type, amount: Number(amount.toFixed(2)), date: formattedDate, time };

  const monthKey = getMonthKeyFromDate(date);

  if (monthKey === getMonthKey()) {
    if (editIndex !== null) {
      expenses[editIndex] = expense;
      editIndex = null;
      addBtn.textContent = 'Add Expense';
    } else {
      expenses.push(expense);
    }
  } else {
    if (!archives[monthKey]) archives[monthKey] = [];
    archives[monthKey].push(expense);
  }

  saveData();
  updateMonthOptions();
  monthSelect.value = monthKey;
  daySelect.value = '';
  updateUI();
  clearInputs();
});

/* ---------------------------------------------------------
   EDIT / DELETE
------------------------------------------------------------*/
function editExpense(index) {
  const selectedMonth = monthSelect.value || getMonthKey();
  const expList = (selectedMonth === getMonthKey()) ? expenses : (archives[selectedMonth] || []);
  const exp = expList[index];
  if (!exp) return;

  const [dd, mm, yyyy] = exp.date.split('-');
  categoryEl.value = exp.category;
  typeEl.value = exp.type !== '—' ? exp.type : '';
  amountEl.value = exp.amount;
  dateEl.value = `${yyyy}-${mm}-${dd}`;
  editIndex = index;

  addBtn.textContent = 'Save Changes';
}

function removeExpense(index) {
  const selectedMonth = monthSelect.value || getMonthKey();
  const expList = (selectedMonth === getMonthKey()) ? expenses : (archives[selectedMonth] || []);

  if (confirm('Are you sure you want to delete this expense?')) {
    expList.splice(index, 1);

    if (selectedMonth === getMonthKey()) expenses = expList;
    else archives[selectedMonth] = expList;

    saveData();
    updateUI();
  }
}

/* ---------------------------------------------------------
   DISPLAY EXPENSE TABLE
------------------------------------------------------------*/
function displayExpenses(list, isCurrentMonth = false) {
  expenseTable.innerHTML = '';
  let total = 0;
  const categoryTotals = {};

  if (!list || list.length === 0) {
    expenseTable.innerHTML = '<tr><td colspan="5">No expenses found.</td></tr>';
    totalEl.textContent = '0';
    highestEl.textContent = 'None';
    if (chart) chart.destroy();
    return;
  }

  list.slice().reverse().forEach((exp, i) => {
    const actualIndex = list.length - 1 - i;

    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${exp.date} <br><small>${exp.time || ''}</small></td>
      <td>${exp.category}</td>
      <td>${exp.type}</td>
      <td style="text-align:right;">${Number(exp.amount).toFixed(2)}</td>
      <td>
        ${isCurrentMonth ? `
          <button class='edit-btn' data-index='${actualIndex}'>Edit</button>
          <button class='remove-btn' data-index='${actualIndex}'>Remove</button>
        ` : ''}
      </td>
    `;
    expenseTable.appendChild(row);

    total += Number(exp.amount);
    categoryTotals[exp.category] =
      (categoryTotals[exp.category] || 0) + Number(exp.amount);
  });

  totalEl.textContent = total.toFixed(2);
  highestEl.textContent =
    Object.keys(categoryTotals).length
      ? Object.keys(categoryTotals).reduce((a, b) =>
          categoryTotals[a] > categoryTotals[b] ? a : b)
      : 'None';

  renderChart(categoryTotals);

  document.querySelectorAll('.edit-btn').forEach(btn =>
    btn.addEventListener('click', e => editExpense(Number(e.target.dataset.index)))
  );

  document.querySelectorAll('.remove-btn').forEach(btn =>
    btn.addEventListener('click', e => removeExpense(Number(e.target.dataset.index)))
  );
}

/* ---------------------------------------------------------
   PIE CHART
------------------------------------------------------------*/
function renderChart(categoryTotals) {
  const labels = Object.keys(categoryTotals);
  const data = Object.values(categoryTotals);

  if (chart) chart.destroy();

  chart = new Chart(chartCtx, {
    type: 'pie',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: [
          '#38bdf8', '#f87171', '#facc15',
          '#4ade80', '#a78bfa'
        ]
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } }
    }
  });
}

/* ---------------------------------------------------------
   UPDATE MONTH SELECT
------------------------------------------------------------*/
function updateMonthOptions() {
  const currentMonth = getMonthKey();
  const allMonths = new Set([currentMonth, ...Object.keys(archives)]);
  monthSelect.innerHTML = '';

  const monthsArr = Array.from(allMonths);

  monthsArr.sort((a, b) => {
    if (a === currentMonth) return -1;
    if (b === currentMonth) return 1;
    return a.localeCompare(b);
  });

  monthsArr.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m === currentMonth ? `${m} (Current)` : m;
    monthSelect.appendChild(opt);
  });

  if (!monthSelect.value) monthSelect.value = currentMonth;
}

/* ---------------------------------------------------------
   UPDATE UI
------------------------------------------------------------*/
function updateUI() {
  const selected = monthSelect.value || getMonthKey();

  if (daySelect.value) {
    const selectedDate = daySelect.value;
    const formatted = formatDate(selectedDate);
    const monthKey = getMonthKeyFromDate(selectedDate);

    const dataList =
      monthKey === getMonthKey() ? expenses : (archives[monthKey] || []);

    const filtered = dataList.filter(e => e.date === formatted);

    if (filtered.length === 0) {
      expenseTable.innerHTML = '<tr><td colspan="5">No expenses found for this day.</td></tr>';
      totalEl.textContent = '0';
      highestEl.textContent = 'None';
      if (chart) chart.destroy();
    } else {
      displayExpenses(filtered, monthKey === getMonthKey());
    }
  } else {
    if (selected === getMonthKey()) displayExpenses(expenses, true);
    else if (archives[selected]) displayExpenses(archives[selected], false);
    else {
      expenseTable.innerHTML = '<tr><td colspan="5">No expenses for this month.</td></tr>';
      totalEl.textContent = '0';
      highestEl.textContent = 'None';
      if (chart) chart.destroy();
    }
  }
}

/* ---------------------------------------------------------
   RESET PAGE
------------------------------------------------------------*/
resetPageBtn.addEventListener("click", () => location.reload());

/* ---------------------------------------------------------
   INDIAN NUMBER FORMAT
------------------------------------------------------------*/
function formatIndianNumber(num) {
  num = Number(num);

  // always force 2 decimals
  let fixed = num.toFixed(2); 
  let [int, dec] = fixed.split('.');

  let last3 = int.slice(-3);
  let other = int.slice(0, -3);

  if (other !== '') {
    let formatted = '';
    while (other.length > 2) {
      formatted = ',' + other.slice(-2) + formatted;
      other = other.slice(0, -2);
    }
    if (other.length > 0) formatted = other + formatted;
    int = formatted + ',' + last3;
  }

  return int + '.' + dec; // perfect, safe, never undefined
}


/* ---------------------------------------------------------
   PROFESSIONAL APPLE-STYLE PDF (NO TIME)
   HELVETICA FONT · CLEAN LAYOUT · PERFECT ALIGNMENT
------------------------------------------------------------*/
document.getElementById("downloadPDF").addEventListener("click", () => {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF("p", "mm", "a4");

  const selectedMonth = monthSelect.value || getMonthKey();
  const selectedDay = daySelect.value;
  let exportList = [];

  if (selectedDay) {
    const formatted = formatDate(selectedDay);
    const mk = getMonthKeyFromDate(selectedDay);
    const list = mk === getMonthKey() ? expenses : (archives[mk] || []);
    exportList = list.filter(e => e.date === formatted);
  } else {
    exportList = selectedMonth === getMonthKey()
      ? [...expenses]
      : ([...(archives[selectedMonth] || [])]);
  }

  if (!exportList.length) {
    alert("No expenses to export!");
    return;
  }

  exportList = exportList.map(e => ({ ...e, amount: Number(e.amount) }));

  exportList.sort((a, b) => {
    const [d1, m1, y1] = a.date.split("-").map(Number);
    const [d2, m2, y2] = b.date.split("-").map(Number);
    return new Date(y1, m1 - 1, d1) - new Date(y2, m2 - 1, d2);
  });

  const margin = 18;
  const pageW = 210;
  const pageH = 297;
  let y = margin + 28;
  let page = 1;
  const rowH = 10;

  const amountColW = 70;
  const dateColX = margin;
  const dateColW = pageW - margin * 2 - amountColW;
  const amountColX = dateColX + dateColW;

  function drawHeader() {
    pdf.setFillColor(250);
    pdf.rect(0, 0, pageW, margin + 8, "F");

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(15);
    pdf.text("Expense Report", margin, margin - 2);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    const sub = selectedDay ? `Date: ${formatDate(selectedDay)}` : `Month: ${selectedMonth}`;
    pdf.text(sub, margin, margin + 6);

    pdf.setFontSize(8);
    const gen = `Generated: ${new Date().toLocaleString()}`;
    const w = pdf.getTextWidth(gen);
    pdf.text(gen, pageW - margin - w, margin + 6);

    pdf.setDrawColor(220);
    pdf.line(margin, margin + 10, pageW - margin, margin + 10);
  }

  function drawTableHeader() {
    pdf.setFillColor(245);
    pdf.rect(dateColX, y, dateColW, rowH, "F");
    pdf.rect(amountColX, y, amountColW, rowH, "F");

    pdf.setDrawColor(220);
    pdf.rect(dateColX, y, dateColW, rowH);
    pdf.rect(amountColX, y, amountColW, rowH);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text("DATE", dateColX + 4, y + 7);

    const amt = "AMOUNT";
    const w = pdf.getTextWidth(amt);
    pdf.text(amt, amountColX + amountColW - 6 - w, y + 7);

    y += rowH;
  }

  function drawFooter() {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    const t = `Page ${page}`;
    const w = pdf.getTextWidth(t);
    pdf.text(t, pageW - margin - w, pageH - 10);
    pdf.text("Generated by Expense Tracker", margin, pageH - 10);
  }

  drawHeader();
  drawTableHeader();

  let total = 0;
  let i = 0;

  for (const exp of exportList) {
    if (y + rowH > pageH - 20) {
      drawFooter();
      pdf.addPage();
      page++;
      y = margin + 28;
      drawHeader();
      drawTableHeader();
    }

    pdf.setFillColor(i % 2 === 0 ? 255 : 248);
    pdf.rect(dateColX, y, dateColW, rowH, "F");
    pdf.rect(amountColX, y, amountColW, rowH, "F");

    pdf.setDrawColor(230);
    pdf.rect(dateColX, y, dateColW, rowH);
    pdf.rect(amountColX, y, amountColW, rowH);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);

    pdf.text(exp.date, dateColX + 4, y + 7);

    const amtStr = formatIndianNumber(exp.amount);
    const w = pdf.getTextWidth(amtStr);
    pdf.text(amtStr, amountColX + amountColW - 6 - w, y + 7);

    total += exp.amount;
    y += rowH;
    i++;
  }

  if (y + rowH > pageH - 20) {
    drawFooter();
    pdf.addPage();
    page++;
    y = margin + 28;
    drawHeader();
    drawTableHeader();
  }

  pdf.setFillColor(240);
  pdf.rect(dateColX, y, dateColW, rowH, "F");
  pdf.rect(amountColX, y, amountColW, rowH, "F");

  pdf.setDrawColor(200);
  pdf.rect(dateColX, y, dateColW, rowH);
  pdf.rect(amountColX, y, amountColW, rowH);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text("TOTAL", dateColX + 4, y + 7);

  const totalStr = formatIndianNumber(total);
  const tw = pdf.getTextWidth(totalStr);
  pdf.text(totalStr, amountColX + amountColW - 6 - tw, y + 7);

  drawFooter();

  const filename = selectedDay
    ? `Expenses-${formatDate(selectedDay)}.pdf`
    : `Expenses-${selectedMonth}.pdf`;

  pdf.save(filename);
});

/* ---------------------------------------------------------
   FINAL INIT
------------------------------------------------------------*/
autoArchiveMonth();
updateMonthOptions();
updateUI();

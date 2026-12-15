<script setup>
import { ref } from 'vue'

// ---- Dữ liệu mẫu: thay bằng dữ liệu thật từ service của bạn ----
const month = ref('08/2026')
const months = ['08/2026', '07/2026', '06/2026']

const honors = [
  { role: 'Duty Engineer tiêu biểu', icon: 'fa-crown', name: 'Tạ Đức Long', info: 'Tổng điểm: 58.0đ (KPI: 20% | Thái độ: 4.8đ)' },
  { role: 'Technician tiêu biểu', icon: 'fa-star', name: 'Lê Thiết Quý', info: 'Tổng điểm: 92.0đ (KPI: 100% | Thái độ: 4.2đ)' },
  { role: 'Carpenter tiêu biểu', icon: 'fa-award', name: 'Nguyễn Quốc Việt', info: 'Tổng điểm: 55.0đ (KPI: 20% | Thái độ: 4.5đ)' },
]

const stats = [
  { cls: 'indigo', icon: 'fa-handshake', label: 'Bàn giao nhiều nhất', name: 'Không có', count: '0 công việc' },
  { cls: 'red', icon: 'fa-rotate-left', label: 'Làm lại nhiều nhất', name: 'Không có', count: '0 công việc' },
  { cls: 'orange', icon: 'fa-bolt', label: 'Hoàn thành nhiều nhất / ca', name: 'Không có', count: '0 công việc' },
  { cls: 'green', icon: 'fa-circle-check', label: 'Hoàn thành nhiều nhất / tháng', name: 'Không có', count: '0 công việc' },
]

const chartTitles = ['Duty Engineer', 'Technician', 'Carpenter']

const groups = [
  {
    title: 'Duty Engineer', cls: 'de',
    rows: [
      { name: 'Tạ Đức Long', detail: 'GS:5 | CC:4 | SK:5 | KH:5 | TP:5', kpi: '20%', attitude: '4.8', rank: '4 (58đ)' },
      { name: 'Võ Tấn Đạt', detail: 'GS:4.8 | CC:5 | SK:4 | KH:4.5 | TP:5', kpi: '20%', attitude: '4.7', rank: '4 (57đ)' },
    ],
  },
  {
    title: 'Technician', cls: 'te',
    rows: [
      { name: 'Nguyễn Anh Duy', detail: 'GS:5 | CC:5 | SK:5 | KH:4.8 | TP:5', kpi: '20%', attitude: '5.0', rank: '4 (60đ)' },
      { name: 'Lê Thiết Quý', detail: 'GS:4 | CC:4.5 | SK:4 | KH:4 | TP:4.5', kpi: '100%', attitude: '4.2', rank: '1 (92đ)', top: true },
    ],
  },
  {
    title: 'Carpenter', cls: 'ca',
    rows: [
      { name: 'Nguyễn Quốc Việt', detail: 'GS:4.5 | CC:4.5 | SK:4 | KH:4.5 | TP:5', kpi: '20%', attitude: '4.5', rank: '4 (55đ)' },
    ],
  },
]

const staffs = [
  { name: 'Tạ Đức Long', role: 'Duty Engineer' },
  { name: 'Võ Tấn Đạt', role: 'Duty Engineer' },
  { name: 'Nguyễn Anh Duy', role: 'Technician' },
  { name: 'Lê Thiết Quý', role: 'Technician' },
  { name: 'Nguyễn Quốc Việt', role: 'Carpenter' },
]
const selectedStaff = ref(staffs[0].name)

const logs = [
  { date: '2026-09-14', shift: '', area: '', content: '', status: 'Làm lại' },
]
</script>

<template>
  <div class="kpi-page">
    <!-- Tiêu đề trang -->
    <section class="card page-head">
      <div>
        <h3><i class="fa-solid fa-chart-line"></i> Thành tích và điểm số KPI kỹ thuật</h3>
        <p>Đánh giá xếp hạng dựa trên trung bình hiệu suất KPI (%) và điểm thái độ chi tiết (1-5).</p>
      </div>
      <div class="head-actions">
        <select v-model="month" class="month-select">
          <option v-for="m in months" :key="m" :value="m">Tháng {{ m }}</option>
        </select>
        <button class="btn btn-sm btn-success"><i class="fa-solid fa-file-excel"></i> Tải bảng vinh danh Excel</button>
        <button class="btn btn-sm btn-primary">Chốt KPI tháng</button>
      </div>
    </section>

    <!-- Bảng vàng -->
    <section class="honor">
      <h3><i class="fa-solid fa-trophy"></i> Bảng xếp hạng thành tích vàng - nhân viên xuất sắc tháng <i class="fa-solid fa-medal"></i></h3>
      <div class="honor-grid">
        <div v-for="h in honors" :key="h.role" class="honor-card">
          <small>{{ h.role }}</small>
          <i class="fa-solid" :class="h.icon"></i>
          <strong>{{ h.name }}</strong>
          <span>{{ h.info }}</span>
        </div>
      </div>
    </section>

    <div class="export-row">
      <button class="btn btn-sm btn-success"><i class="fa-solid fa-file-excel"></i> Xuất thống kê tháng</button>
    </div>

    <!-- 4 thẻ thống kê -->
    <section class="stat-grid">
      <div v-for="s in stats" :key="s.label" class="stat" :class="s.cls">
        <span class="stat-icon"><i class="fa-solid" :class="s.icon"></i></span>
        <div>
          <small>{{ s.label }}</small>
          <strong>{{ s.name }}</strong>
          <span>{{ s.count }}</span>
        </div>
      </div>
    </section>

    <!-- Biểu đồ: gắn Chart.js / vue-chartjs vào .chart-box -->
    <section class="chart-grid">
      <div v-for="t in chartTitles" :key="t" class="card chart-card">
        <h4>{{ t }} ranking chart</h4>
        <div class="chart-box"><canvas></canvas></div>
      </div>
    </section>

    <!-- Đánh giá thái độ & xếp hạng -->
    <section class="card">
      <div class="card-head">
        <h4><i class="fa-solid fa-clipboard-user"></i> Đánh giá thái độ &amp; xếp hạng tích hợp (KPI % + điểm thái độ)</h4>
        <div class="head-actions">
          <button class="btn btn-sm btn-success"><i class="fa-solid fa-file-excel"></i> Xuất Excel KPI tổng hợp</button>
          <button class="btn btn-sm btn-primary"><i class="fa-solid fa-user"></i> Xuất Excel KPI cá nhân</button>
        </div>
      </div>

      <div class="eval-grid">
        <div v-for="g in groups" :key="g.title">
          <div class="group-title" :class="g.cls">{{ g.title }}</div>
          <table class="data-table">
            <thead>
              <tr><th class="left">Họ &amp; tên</th><th>KPI %</th><th>Thái độ</th><th>Xếp hạng</th></tr>
            </thead>
            <tbody>
              <tr v-for="r in g.rows" :key="r.name">
                <td class="left">
                  <strong>{{ r.name }}</strong>
                  <small>{{ r.detail }}</small>
                </td>
                <td class="kpi">{{ r.kpi }}</td>
                <td><span class="pill pill-warn">{{ r.attitude }} <i class="fa-solid fa-pen"></i></span></td>
                <td><span class="pill" :class="r.top ? 'pill-top' : 'pill-mute'">{{ r.rank }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Nhật ký công việc -->
    <section class="card">
      <div class="card-head">
        <h4><i class="fa-solid fa-list-check"></i> Nhật ký công việc chi tiết trong tháng</h4>
        <div class="head-actions">
          <button class="btn btn-sm btn-primary"><i class="fa-solid fa-file-lines"></i> Tải từng lịch sử</button>
          <button class="btn btn-sm btn-primary"><i class="fa-solid fa-file-lines"></i> Tải toàn bộ</button>
        </div>
      </div>

      <div class="log-body">
        <ul class="staff-list">
          <li
            v-for="s in staffs"
            :key="s.name"
            :class="{ active: selectedStaff === s.name }"
            @click="selectedStaff = s.name"
          >
            <span>{{ s.name }}</span>
            <small>{{ s.role }}</small>
          </li>
        </ul>

        <div class="log-scroll">
          <table class="data-table log-table">
            <thead>
              <tr>
                <th class="left">Ngày</th><th class="left">Ca trực</th><th class="left">Khu vực</th>
                <th class="left">Nội dung công việc</th><th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(l, i) in logs" :key="i">
                <td class="left">{{ l.date }}</td>
                <td class="left">{{ l.shift }}</td>
                <td class="left">{{ l.area }}</td>
                <td class="left">{{ l.content }}</td>
                <td><span class="pill pill-info">{{ l.status }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.kpi-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  max-width: 1400px;
  margin: 0 auto;
}

/* ---- Card + tiêu đề dùng chung ---- */
.card {
  padding: 1.25rem 1.5rem;
  background-color: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.card h3,
.card h4 {
  margin: 0;
  font-size: 1rem;
}

.card h3 i,
.card h4 i {
  margin-right: 0.45rem;
  color: var(--color-primary);
}

.card-head,
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.card-head {
  margin-bottom: 1rem;
}

.page-head p {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: var(--color-text-light);
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

/* ---- Nút ---- */
.btn-sm {
  padding: 0.4rem 0.8rem;
  font-size: 0.75rem;
}

.btn-success {
  background-color: var(--color-success);
  color: #ffffff;
}
.btn-success:hover {
  background-color: #15803d;
}

.month-select {
  width: auto;
  padding: 0.4rem 0.7rem;
  font-size: 0.8rem;
  font-weight: 600;
}

/* ---- Bảng vàng ---- */
.honor {
  padding: 1.25rem 1.5rem 1.5rem;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #f59e0b 0%, #f97316 100%);
  color: #ffffff;
}

.honor h3 {
  margin: 0 0 1rem;
  text-align: center;
  font-size: 1rem;
  color: #ffffff;
}

.honor h3 i {
  margin: 0 0.4rem;
}

.honor-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.honor-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  padding: 1rem;
  background-color: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: var(--radius-md);
  text-align: center;
}

.honor-card small {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  opacity: 0.85;
}

.honor-card > i {
  font-size: 1.8rem;
  color: #fde68a;
}

.honor-card strong {
  font-family: var(--font-headline);
  font-size: 1rem;
}

.honor-card span {
  font-size: 0.72rem;
  opacity: 0.9;
}

.export-row {
  display: flex;
  justify-content: flex-end;
  margin: -0.25rem 0;
}

/* ---- 4 thẻ thống kê ---- */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
}

.stat {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 1rem 1.1rem;
  border-radius: var(--radius-md);
  color: #ffffff;
}

.stat.indigo { background-color: #4f46e5; }
.stat.red    { background-color: #dc2626; }
.stat.orange { background-color: #d97706; }
.stat.green  { background-color: #059669; }

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 46px;
  height: 46px;
  border-radius: var(--radius-sm);
  background-color: rgba(255, 255, 255, 0.2);
  font-size: 1.3rem;
}

.stat small {
  display: block;
  font-size: 0.62rem;
  font-weight: 700;
  text-transform: uppercase;
  opacity: 0.85;
}

.stat strong {
  display: block;
  font-family: var(--font-headline);
  font-size: 1rem;
}

.stat span {
  font-size: 0.75rem;
  opacity: 0.9;
}

/* ---- Biểu đồ ---- */
.chart-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.chart-card h4 {
  margin-bottom: 0.9rem;
  font-size: 0.75rem;
  text-transform: uppercase;
  color: var(--color-text-light);
}

.chart-box {
  position: relative;
  height: 240px;
}

.chart-box canvas {
  width: 100% !important;
  height: 100% !important;
}

/* ---- Bảng dữ liệu dùng chung ---- */
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
  text-align: center;
}

.data-table th {
  padding: 0.55rem 0.7rem;
  background-color: var(--color-bg-mute);
  color: var(--color-text-light);
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  border: 1px solid var(--color-border);
}

.data-table td {
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--color-border);
}

.data-table .left {
  text-align: left;
}

.data-table td small {
  display: block;
  font-size: 0.65rem;
  color: var(--color-text-light);
}

.data-table .kpi {
  font-weight: 700;
  color: var(--color-primary);
}

/* ---- Nhãn nhỏ (pill) ---- */
.pill {
  display: inline-block;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
}

.pill-warn { background-color: rgba(245, 158, 11, 0.18); color: color-mix(in srgb, var(--color-warning) 60%, var(--color-text)); }
.pill-mute { background-color: var(--color-bg-mute); color: var(--color-text-light); }
.pill-top  { background-color: rgba(22, 163, 74, 0.16); color: var(--color-success); }
.pill-info { background-color: var(--color-tertiary); color: var(--color-primary); }

.pill i {
  margin-left: 0.2rem;
  font-size: 0.6rem;
}

/* ---- Đánh giá & xếp hạng ---- */
.eval-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.25rem;
}

.group-title {
  margin-bottom: 0.6rem;
  padding: 0.4rem 0.7rem;
  border-radius: var(--radius-sm);
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
}

.group-title.de { background-color: rgba(2, 132, 199, 0.14); color: var(--color-primary); }
.group-title.te { background-color: rgba(22, 163, 74, 0.14); color: var(--color-success); }
.group-title.ca { background-color: rgba(220, 38, 38, 0.12); color: var(--color-danger); }

/* ---- Nhật ký công việc ---- */
.log-body {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 1.25rem;
}

.staff-list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 340px;
  overflow-y: auto;
}

.staff-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.75rem;
  border-radius: var(--radius-sm);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.staff-list li small {
  font-size: 0.65rem;
  font-weight: 500;
  color: var(--color-text-light);
}

.staff-list li:hover {
  background-color: var(--color-bg-mute);
}

.staff-list li.active {
  background-color: var(--color-primary);
  color: #ffffff;
}
.staff-list li.active small {
  color: rgba(255, 255, 255, 0.8);
}

.log-scroll {
  max-height: 340px;
  overflow: auto;
}

.log-table th {
  position: sticky;
  top: 0;
}

/* ---- Màn hình nhỏ ---- */
@media (max-width: 1100px) {
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .chart-grid,
  .eval-grid,
  .honor-grid { grid-template-columns: 1fr; }
  .log-body { grid-template-columns: 1fr; }
}
</style>
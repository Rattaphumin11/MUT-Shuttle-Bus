import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  RefreshCw,
  Plus,
  Trash2,
  Edit,
  Play,
  Download,
  Copy,
  Check,
  Search,
  Table as TableIcon,
  Layers,
  Code,
  AlertCircle,
  FileText,
  Clock,
  CheckCircle2,
  X,
  Server,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { getDatabase, reloadDatabaseFromStorage } from '../data/mockDatabase';

interface ColumnDef {
  cid?: number;
  name: string;
  type: string;
  pk?: boolean | number;
  notNull?: boolean | number;
  defaultValue?: any;
}

interface TableSummary {
  name: string;
  rowCount: number;
  columns: ColumnDef[];
  primaryKey: string | null;
  isSystem: boolean;
}

export function SqlDatabaseStudio({ onClose }: { onClose?: () => void }) {
  const [activeTab, setActiveTab] = useState<'tables' | 'query' | 'schema' | 'history'>('tables');
  const [tables, setTables] = useState<TableSummary[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('app_users');
  const [tableData, setTableData] = useState<{
    columns: ColumnDef[];
    rows: any[];
    total: number;
    primaryKey: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [tableFilter, setTableFilter] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New Table Modal State
  const [showNewTableModal, setShowNewTableModal] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [newTableCols, setNewTableCols] = useState<
    { name: string; type: string; primaryKey: boolean; notNull: boolean; defaultValue: string }[]
  >([
    { name: 'id', type: 'INTEGER', primaryKey: true, notNull: true, defaultValue: '' },
    { name: 'name', type: 'TEXT', primaryKey: false, notNull: true, defaultValue: '' },
  ]);

  // Add Column Modal State
  const [showAddColModal, setShowAddColModal] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState('TEXT');
  const [newColNotNull, setNewColNotNull] = useState(false);
  const [newColDefault, setNewColDefault] = useState('');

  // Row Edit / Insert Modal State
  const [showRowModal, setShowRowModal] = useState(false);
  const [isEditingRow, setIsEditingRow] = useState(false);
  const [editingRowOriginal, setEditingRowOriginal] = useState<any>(null);
  const [rowFormData, setRowFormData] = useState<Record<string, any>>({});

  // Custom Confirmation Modal State (replaces window.confirm for iframe safety)
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  // Query Console State
  const [sqlQuery, setSqlQuery] = useState('SELECT * FROM app_users LIMIT 20;');
  const [queryResult, setQueryResult] = useState<any>(null);
  const [executingQuery, setExecutingQuery] = useState(false);

  // Schema Export State
  const [exportFormat, setExportFormat] = useState<'oracle' | 'sqlite'>('oracle');
  const [exportedScript, setExportedScript] = useState<string>('');
  const [copiedScript, setCopiedScript] = useState(false);
  const [loadingScript, setLoadingScript] = useState(false);

  // Operation Logs
  const [syncLogs, setSyncLogs] = useState<
    { time: string; type: string; detail: string; status: 'ok' | 'err' }[]
  >([]);

  const addLog = useCallback((type: string, detail: string, status: 'ok' | 'err' = 'ok') => {
    setSyncLogs((prev) => [
      {
        time: new Date().toLocaleTimeString('th-TH'),
        type,
        detail,
        status,
      },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  };

  // Load list of tables
  const loadTables = useCallback(async (selectDefault?: string) => {
    setLoading(true);
    try {
      const res = await api.getSqlTables();
      if (res && res.tables) {
        setTables(res.tables);
        if (selectDefault) {
          setSelectedTable(selectDefault);
        } else if (res.tables.length > 0 && !res.tables.some((t: any) => t.name === selectedTable)) {
          setSelectedTable(res.tables[0].name);
        }
      }
    } catch (err: any) {
      showToast('error', 'ไม่สามารถโหลดรายชื่อตาราง SQL ได้: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedTable]);

  // Load data for the selected table
  const loadTableData = useCallback(async (tableName: string, search = '') => {
    if (!tableName) return;
    setLoading(true);
    try {
      const res = await api.getSqlTableData(tableName, 1, 100, search);
      if (res && res.success) {
        setTableData({
          columns: res.columns || [],
          rows: res.rows || [],
          total: res.total || 0,
          primaryKey: res.primaryKey || 'id',
        });
      } else {
        setTableData(null);
      }
    } catch (err: any) {
      showToast('error', `ไม่สามารถโหลดข้อมูลตาราง ${tableName}: ` + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    if (selectedTable) {
      loadTableData(selectedTable, searchTerm);
    }
  }, [selectedTable, searchTerm, loadTableData]);

  // Action: Full Sync Web Data -> SQL
  const handleSyncWebToSql = async () => {
    setSyncing(true);
    try {
      const webData = getDatabase();
      const res = await api.syncWebToSql(webData);
      if (res && res.success) {
        showToast('success', 'ซิงค์ข้อมูลจากหน้าเว็บลง SQL สำเร็จครบทุกตาราง!');
        addLog('SYNC_WEB_TO_SQL', `ซิงค์สำเร็จ (${Object.keys(res.syncedCounts || {}).length} ตาราง)`, 'ok');
        await loadTables(selectedTable);
        await loadTableData(selectedTable);
      } else {
        throw new Error(res?.message || 'การซิงค์ล้มเหลว');
      }
    } catch (err: any) {
      showToast('error', 'เกิดข้อผิดพลาดในการซิงค์: ' + err.message);
      addLog('SYNC_WEB_TO_SQL', err.message, 'err');
    } finally {
      setSyncing(false);
    }
  };

  // Action: Pull SQL Data -> Web State
  const handlePullSqlToWeb = async () => {
    setLoading(true);
    try {
      const res = await api.pullSqlToWeb();
      if (res && res.success && res.dump) {
        reloadDatabaseFromStorage();
        showToast('success', 'ดึงข้อมูลจาก SQL อัปเดตกลับมายังระบบหน้าเว็บสำเร็จ!');
        addLog('PULL_SQL_TO_WEB', 'ดึงข้อมูลจาก SQL เข้าสู่หน่วยความจำหน้าเว็บ', 'ok');
      } else {
        throw new Error(res?.error || 'ไม่สามารถดึงข้อมูลได้');
      }
    } catch (err: any) {
      showToast('error', 'ไม่สามารถดึงข้อมูลจาก SQL: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Action: Create New Table
  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableName.trim()) {
      showToast('error', 'กรุณาระบุชื่อตาราง');
      return;
    }
    if (newTableCols.length === 0) {
      showToast('error', 'ต้องมีอย่างน้อย 1 คอลัมน์');
      return;
    }

    try {
      const formattedCols = newTableCols.map((c) => ({
        name: c.name.trim(),
        type: c.type,
        primaryKey: c.primaryKey,
        notNull: c.notNull,
        defaultValue: c.defaultValue.trim() || undefined,
      }));

      const res = await api.createSqlTable(newTableName.trim(), formattedCols);
      if (res && res.success) {
        showToast('success', res.message || `สร้างตาราง "${newTableName}" สำเร็จ`);
        addLog('CREATE_TABLE', `สร้างตารางใหม่: ${newTableName}`, 'ok');
        setShowNewTableModal(false);
        const createdName = newTableName.trim();
        setNewTableName('');
        setNewTableCols([
          { name: 'id', type: 'INTEGER', primaryKey: true, notNull: true, defaultValue: '' },
          { name: 'name', type: 'TEXT', primaryKey: false, notNull: true, defaultValue: '' },
        ]);
        await loadTables(createdName);
        setSelectedTable(createdName);
      } else {
        throw new Error(res?.error || 'ไม่สามารถสร้างตารางได้');
      }
    } catch (err: any) {
      showToast('error', err.message);
      addLog('CREATE_TABLE_ERROR', err.message, 'err');
    }
  };

  // Action: Drop Table
  const handleDropTable = (tableNameToDrop: string) => {
    setConfirmModal({
      title: 'ยืนยันการลบตารางฐานข้อมูล',
      message: `คุณแน่ใจหรือไม่ว่าต้องการลบตาราง "${tableNameToDrop}"? การกระทำนี้ไม่สามารถย้อนกลับได้`,
      confirmLabel: 'ยืนยันการลบตาราง',
      onConfirm: async () => {
        setConfirmModal(null);
        try {
          const res = await api.dropSqlTable(tableNameToDrop);
          if (res && res.success) {
            showToast('success', res.message || `ลบตาราง "${tableNameToDrop}" สำเร็จ`);
            addLog('DROP_TABLE', `ลบตาราง: ${tableNameToDrop}`, 'ok');
            await loadTables();
          } else {
            throw new Error(res?.error || 'ไม่สามารถลบตารางได้');
          }
        } catch (err: any) {
          showToast('error', err.message);
          addLog('DROP_TABLE_ERROR', err.message, 'err');
        }
      },
    });
  };

  // Action: Add Column to Table
  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) {
      showToast('error', 'กรุณาระบุชื่อคอลัมน์');
      return;
    }

    try {
      const res = await api.addSqlColumn(selectedTable, {
        name: newColName.trim(),
        type: newColType,
        notNull: newColNotNull,
        defaultValue: newColDefault.trim() || undefined,
      });

      if (res && res.success) {
        showToast('success', res.message || `เพิ่มคอลัมน์ "${newColName}" สำเร็จ`);
        addLog('ADD_COLUMN', `เพิ่มคอลัมน์ ${newColName} ใน ${selectedTable}`, 'ok');
        setShowAddColModal(false);
        setNewColName('');
        setNewColDefault('');
        await loadTables(selectedTable);
        await loadTableData(selectedTable);
      } else {
        throw new Error(res?.error || 'ไม่สามารถเพิ่มคอลัมน์ได้');
      }
    } catch (err: any) {
      showToast('error', err.message);
      addLog('ADD_COLUMN_ERROR', err.message, 'err');
    }
  };

  // Open modal to insert new row
  const handleOpenInsertModal = () => {
    if (!tableData) return;
    const initialValues: Record<string, any> = {};
    tableData.columns.forEach((c) => {
      initialValues[c.name] = '';
    });
    setRowFormData(initialValues);
    setIsEditingRow(false);
    setShowRowModal(true);
  };

  // Open modal to edit existing row
  const handleOpenEditModal = (row: any) => {
    setRowFormData({ ...row });
    setEditingRowOriginal({ ...row });
    setIsEditingRow(true);
    setShowRowModal(true);
  };

  // Save row (Insert or Update)
  const handleSaveRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableData) return;

    try {
      const pkCol = tableData.primaryKey;
      if (isEditingRow) {
        const pkVal = editingRowOriginal[pkCol];
        const res = await api.updateSqlRow(selectedTable, pkCol, pkVal, rowFormData);
        if (res && res.success) {
          showToast('success', `อัปเดตข้อมูลในตาราง "${selectedTable}" สำเร็จ`);
          addLog('UPDATE_ROW', `อัปเดตแถวใน ${selectedTable} (${pkCol}=${pkVal})`, 'ok');
          setShowRowModal(false);
          await loadTableData(selectedTable);
        } else {
          throw new Error(res?.error || 'ไม่สามารถอัปเดตข้อมูลได้');
        }
      } else {
        const res = await api.insertSqlRow(selectedTable, rowFormData);
        if (res && res.success) {
          showToast('success', `เพิ่มข้อมูลใหม่ในตาราง "${selectedTable}" สำเร็จ`);
          addLog('INSERT_ROW', `เพิ่มแถวใหม่ใน ${selectedTable}`, 'ok');
          setShowRowModal(false);
          await loadTables(selectedTable);
          await loadTableData(selectedTable);
        } else {
          throw new Error(res?.error || 'ไม่สามารถเพิ่มข้อมูลได้');
        }
      }
    } catch (err: any) {
      showToast('error', err.message);
      addLog('SAVE_ROW_ERROR', err.message, 'err');
    }
  };

  // Delete single row
  const handleDeleteRow = (row: any) => {
    if (!tableData) return;
    const pkCol = tableData.primaryKey;
    const pkVal = row[pkCol];

    setConfirmModal({
      title: 'ยืนยันการลบแถวข้อมูล',
      message: `ยืนยันการลบแถวข้อมูลนี้ (${pkCol} = ${pkVal}) ออกจากตาราง ${selectedTable}?`,
      confirmLabel: 'ลบแถวข้อมูล',
      onConfirm: async () => {
        setConfirmModal(null);
        try {
          const res = await api.deleteSqlRow(selectedTable, pkCol, pkVal);
          if (res && res.success) {
            showToast('success', `ลบข้อมูลจากตาราง "${selectedTable}" สำเร็จ`);
            addLog('DELETE_ROW', `ลบแถวใน ${selectedTable} (${pkCol}=${pkVal})`, 'ok');
            await loadTables(selectedTable);
            await loadTableData(selectedTable);
          } else {
            throw new Error(res?.error || 'ไม่สามารถลบข้อมูลได้');
          }
        } catch (err: any) {
          showToast('error', err.message);
          addLog('DELETE_ROW_ERROR', err.message, 'err');
        }
      },
    });
  };

  // Action: Execute SQL query in Query Console
  const handleExecuteQuery = async () => {
    if (!sqlQuery.trim()) return;
    setExecutingQuery(true);
    try {
      const res = await api.executeSqlQuery(sqlQuery.trim());
      setQueryResult(res);
      if (res && res.success) {
        addLog('SQL_EXEC', `รันคำสั่งสำเร็จ: ${sqlQuery.slice(0, 40)}...`, 'ok');
        if (res.type === 'ddl' || res.type === 'mutate') {
          await loadTables();
          if (selectedTable) await loadTableData(selectedTable);
        }
      } else {
        addLog('SQL_EXEC_ERROR', res?.message || 'ข้อผิดพลาดใน SQL', 'err');
      }
    } catch (err: any) {
      setQueryResult({ success: false, message: err.message, executionTimeMs: 0 });
      addLog('SQL_EXEC_ERROR', err.message, 'err');
    } finally {
      setExecutingQuery(false);
    }
  };

  // Action: Load Exported Script
  const loadExportScript = useCallback(async (fmt: 'oracle' | 'sqlite') => {
    setLoadingScript(true);
    try {
      const res = await api.exportSqlScript(fmt);
      if (res && res.success) {
        setExportedScript(res.script);
      }
    } catch (err: any) {
      showToast('error', 'ไม่สามารถสร้างสคริปต์ SQL ได้: ' + err.message);
    } finally {
      setLoadingScript(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'schema') {
      loadExportScript(exportFormat);
    }
  }, [activeTab, exportFormat, loadExportScript]);

  const handleCopyScript = () => {
    navigator.clipboard.writeText(exportedScript);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
    showToast('success', 'คัดลอกสคริปต์ SQL ไปยังคลิปบอร์ดแล้ว!');
  };

  const handleDownloadScript = () => {
    const blob = new Blob([exportedScript], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mut_shuttle_${exportFormat}_dump_${Date.now()}.sql`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('success', `ดาวน์โหลดไฟล์ .sql (${exportFormat.toUpperCase()}) สำเร็จ!`);
  };

  const currentTableObj = tables.find((t) => t.name === selectedTable);
  const filteredTables = tables.filter((t) =>
    t.name.toLowerCase().includes(tableFilter.toLowerCase())
  );
  const totalDbRecords = tables.reduce((acc, t) => acc + t.rowCount, 0);

  return (
    <div className="bg-slate-50 min-h-screen text-slate-800 flex flex-col font-sans">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-xl text-white text-sm font-medium transition-all transform translate-y-0 ${
            notification.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
          )}
          <span>{notification.message}</span>
          <button
            onClick={() => setNotification(null)}
            className="ml-2 text-white/80 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Banner / Studio Header */}
      <div className="bg-slate-900 text-white border-b border-slate-800 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-600 rounded-xl shadow-md text-white flex items-center justify-center">
                <Database className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                    ศูนย์จัดการฐานข้อมูล SQL & ซิงค์ข้อมูล
                  </h1>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    SQL Engine Active
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                  เชื่อมต่อและซิงค์ข้อมูลลงตาราง SQL (MUT Shuttle Bus) — แก้ไข, ลบ, เพิ่มตารางใหม่ได้ทั้งหมด
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button
                onClick={handleSyncWebToSql}
                disabled={syncing}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition active:scale-95 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'กำลังซิงค์ลง SQL...' : 'ซิงค์ข้อมูลเว็บลง SQL ทั้งหมด'}</span>
              </button>

              <button
                onClick={handlePullSqlToWeb}
                disabled={loading}
                className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-medium rounded-lg border border-slate-700 transition"
                title="ดึงข้อมูลล่าสุดจาก SQL กลับมาอัปเดตบนหน้าเว็บ"
              >
                <Download className="w-4 h-4" />
                <span>ดึงจาก SQL เข้าเว็บ</span>
              </button>

              <button
                onClick={() => setShowNewTableModal(true)}
                className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium rounded-lg shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มตารางใหม่</span>
              </button>

              {onClose && (
                <button
                  onClick={onClose}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Stat Summary Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-800/80 text-xs text-slate-300">
            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
              <div className="text-slate-400">จำนวนตารางทั้งหมด</div>
              <div className="text-base font-bold text-white mt-0.5">{tables.length} ตาราง</div>
            </div>
            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
              <div className="text-slate-400">เรคคอร์ดทั้งหมดใน SQL</div>
              <div className="text-base font-bold text-emerald-400 mt-0.5">{totalDbRecords.toLocaleString()} แถว</div>
            </div>
            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
              <div className="text-slate-400">ฐานข้อมูลที่ใช้งาน</div>
              <div className="text-base font-semibold text-blue-300 mt-0.5 truncate">server/mut_shuttle.db</div>
            </div>
            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
              <div className="text-slate-400">ความเข้ากันได้</div>
              <div className="text-base font-semibold text-purple-300 mt-0.5">Oracle MUT & SQLite</div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-1 sm:space-x-3 border-t border-slate-800">
          <button
            onClick={() => setActiveTab('tables')}
            className={`flex items-center gap-2 py-3 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 transition ${
              activeTab === 'tables'
                ? 'border-blue-500 text-blue-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <TableIcon className="w-4 h-4" />
            <span>จัดการตารางและข้อมูล ({tables.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('query')}
            className={`flex items-center gap-2 py-3 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 transition ${
              activeTab === 'query'
                ? 'border-blue-500 text-blue-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <Code className="w-4 h-4" />
            <span>SQL Query Console</span>
          </button>

          <button
            onClick={() => setActiveTab('schema')}
            className={`flex items-center gap-2 py-3 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 transition ${
              activeTab === 'schema'
                ? 'border-blue-500 text-blue-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>สคริปต์ SQL (Oracle/MUT)</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 py-3 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 transition ${
              activeTab === 'history'
                ? 'border-blue-500 text-blue-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>ประวัติการทำงาน ({syncLogs.length})</span>
          </button>
        </div>
      </div>

      {/* Main Studio Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full flex-1">
        {/* TAB 1: Tables & Data Management */}
        {activeTab === 'tables' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Tables List */}
            <div className="lg:col-span-4 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[750px]">
              <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    <Layers className="w-4 h-4 text-blue-600" />
                    <span>ตารางในระบบ ({tables.length})</span>
                  </div>
                  <button
                    onClick={() => setShowNewTableModal(true)}
                    className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 px-2 py-1 bg-blue-50 hover:bg-blue-100 rounded-md transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่มตาราง</span>
                  </button>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={tableFilter}
                    onChange={(e) => setTableFilter(e.target.value)}
                    placeholder="ค้นหาชื่อตาราง..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-1">
                {filteredTables.map((t) => {
                  const isSelected = t.name === selectedTable;
                  return (
                    <div
                      key={t.name}
                      onClick={() => setSelectedTable(t.name)}
                      className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition text-xs ${
                        isSelected
                          ? 'bg-blue-50 text-blue-900 font-semibold border-l-4 border-blue-600 pl-2'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <TableIcon
                          className={`w-4 h-4 flex-shrink-0 ${
                            isSelected ? 'text-blue-600' : 'text-slate-400'
                          }`}
                        />
                        <div className="truncate">
                          <span className="font-mono">{t.name}</span>
                          {!t.isSystem && (
                            <span className="ml-1.5 px-1.5 py-0.2 rounded text-[10px] bg-amber-100 text-amber-700 font-sans">
                              ตารางใหม่
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                            isSelected
                              ? 'bg-blue-200/80 text-blue-800'
                              : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                          }`}
                        >
                          {t.rowCount}
                        </span>

                        {!t.isSystem && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDropTable(t.name);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded opacity-0 group-hover:opacity-100 transition"
                            title="ลบตารางนี้"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {filteredTables.length === 0 && (
                  <div className="p-6 text-center text-xs text-slate-400">
                    ไม่พบตารางที่ตรงกับคำค้นหา
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Table Data & Schema Viewer */}
            <div className="lg:col-span-8 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[750px]">
              {/* Table Data Header */}
              <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-bold font-mono text-slate-900">
                      {selectedTable}
                    </h2>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-sans">
                      {tableData?.total || 0} เรคคอร์ด
                    </span>
                    {currentTableObj?.primaryKey && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-mono">
                        PK: {currentTableObj.primaryKey}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {currentTableObj?.columns.length || 0} คอลัมน์ ({currentTableObj?.columns.map((c) => c.name).join(', ')})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleOpenInsertModal}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่มแถวข้อมูล</span>
                  </button>

                  <button
                    onClick={() => setShowAddColModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg border border-slate-300 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่มคอลัมน์</span>
                  </button>

                  <button
                    onClick={() => loadTableData(selectedTable, searchTerm)}
                    className="p-1.5 text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 transition"
                    title="รีเฟรชตาราง"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>

                  {!currentTableObj?.isSystem && (
                    <button
                      onClick={() => handleDropTable(selectedTable)}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-medium rounded-lg border border-rose-200 transition"
                      title="ลบตารางนี้"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบตาราง</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Search in table */}
              <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex items-center justify-between">
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={`ค้นหาในตาราง ${selectedTable}...`}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="text-xs text-slate-400">
                  แสดงแถว 1 ถึง {tableData?.rows.length || 0} จากทั้งหมด {tableData?.total || 0}
                </div>
              </div>

              {/* Data Grid */}
              <div className="flex-1 overflow-auto">
                {tableData && tableData.columns.length > 0 ? (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-700 sticky top-0 z-10 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-2.5 w-16 text-center text-slate-400">#</th>
                        {tableData.columns.map((col) => (
                          <th key={col.name} className="p-2.5 font-mono whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <span>{col.name}</span>
                              <span className="text-[10px] font-sans font-normal text-slate-400 px-1 py-0.2 bg-slate-200/60 rounded">
                                {col.type}
                              </span>
                              {col.pk && (
                                <span className="text-[9px] font-sans px-1 py-0.2 bg-purple-100 text-purple-700 font-bold rounded">
                                  PK
                                </span>
                              )}
                            </div>
                          </th>
                        ))}
                        <th className="p-2.5 w-24 text-right pr-4 sticky right-0 bg-slate-100 shadow-sm">
                          จัดการ
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {tableData.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-blue-50/40 transition group">
                          <td className="p-2.5 text-center text-slate-400 font-sans text-[11px]">
                            {idx + 1}
                          </td>
                          {tableData.columns.map((col) => {
                            const val = row[col.name];
                            return (
                              <td
                                key={col.name}
                                className="p-2.5 max-w-xs truncate text-slate-700"
                                title={String(val !== null && val !== undefined ? val : '')}
                              >
                                {val === null || val === undefined ? (
                                  <span className="text-slate-300 italic">NULL</span>
                                ) : typeof val === 'boolean' ? (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold ${
                                      val ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                                    }`}
                                  >
                                    {String(val)}
                                  </span>
                                ) : (
                                  String(val)
                                )}
                              </td>
                            );
                          })}
                          <td className="p-2.5 text-right pr-4 whitespace-nowrap sticky right-0 bg-white group-hover:bg-blue-50/40 transition">
                            <div className="flex items-center justify-end gap-1.5 font-sans">
                              <button
                                onClick={() => handleOpenEditModal(row)}
                                className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-100 rounded transition"
                                title="แก้ไขแถวนี้"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteRow(row)}
                                className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-100 rounded transition"
                                title="ลบแถวนี้"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {tableData.rows.length === 0 && (
                        <tr>
                          <td
                            colSpan={tableData.columns.length + 2}
                            className="p-12 text-center text-slate-400 font-sans text-xs"
                          >
                            ตารางนี้ยังไม่มีข้อมูล กดปุ่ม "เพิ่มแถวข้อมูล" เพื่อเพิ่มเรคคอร์ดแรก
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-12 text-center text-slate-400 text-xs">
                    กำลังโหลดข้อมูลตาราง...
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SQL Query Console */}
        {activeTab === 'query' && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Code className="w-5 h-5 text-blue-600" />
                  <span>SQL Query Console (รันคำสั่งโดยตรง)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  พิมพ์คำสั่ง SQL เช่น SELECT, INSERT, UPDATE, DELETE, CREATE TABLE, หรือ ALTER TABLE
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExecuteQuery}
                  disabled={executingQuery || !sqlQuery.trim()}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition active:scale-95 disabled:opacity-50"
                >
                  <Play className={`w-3.5 h-3.5 fill-current ${executingQuery ? 'animate-spin' : ''}`} />
                  <span>{executingQuery ? 'กำลังประมวลผล...' : 'รันคำสั่ง SQL'}</span>
                </button>
              </div>
            </div>

            {/* Query Presets */}
            <div className="px-4 py-2.5 bg-slate-100/70 border-b border-slate-200 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-600 mr-1">ตัวอย่างคำสั่ง:</span>
              <button
                onClick={() => setSqlQuery('SELECT * FROM app_users;')}
                className="px-2.5 py-1 bg-white hover:bg-slate-200 border border-slate-300 rounded text-slate-700 font-mono text-[11px] transition"
              >
                ดูผู้ใช้งาน (app_users)
              </button>
              <button
                onClick={() => setSqlQuery('SELECT * FROM trips WHERE trip_status = \'scheduled\';')}
                className="px-2.5 py-1 bg-white hover:bg-slate-200 border border-slate-300 rounded text-slate-700 font-mono text-[11px] transition"
              >
                ดูรอบรถที่มี (trips)
              </button>
              <button
                onClick={() =>
                  setSqlQuery(
                    'SELECT t.trip_id, r.route_name, t.departure_time, t.remaining_seats FROM trips t JOIN bus_routes r ON t.route_id = r.route_id;'
                  )
                }
                className="px-2.5 py-1 bg-white hover:bg-slate-200 border border-slate-300 rounded text-slate-700 font-mono text-[11px] transition"
              >
                JOIN รอบรถ + สายรถ
              </button>
              <button
                onClick={() =>
                  setSqlQuery(
                    'SELECT b.booking_code, u.full_name, bd.seats_count, bd.status FROM bookings b JOIN app_users u ON b.user_id = u.user_id JOIN booking_details bd ON b.booking_id = bd.booking_id;'
                  )
                }
                className="px-2.5 py-1 bg-white hover:bg-slate-200 border border-slate-300 rounded text-slate-700 font-mono text-[11px] transition"
              >
                JOIN การจอง + ผู้โดยสาร
              </button>
              <button
                onClick={() =>
                  setSqlQuery(
                    'CREATE TABLE IF NOT EXISTS bus_maintenance (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  bus_id TEXT NOT NULL,\n  service_date TEXT NOT NULL,\n  cost REAL DEFAULT 0,\n  details TEXT\n);'
                  )
                }
                className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 rounded font-mono text-[11px] transition"
              >
                สร้างตารางซ่อมบำรุงรถ (CREATE TABLE)
              </button>
            </div>

            {/* SQL Textarea */}
            <div className="p-4 bg-slate-900">
              <textarea
                value={sqlQuery}
                onChange={(e) => setSqlQuery(e.target.value)}
                rows={6}
                placeholder="ป้อนคำสั่ง SQL ที่ต้องการรัน..."
                className="w-full bg-slate-900 text-emerald-400 font-mono text-xs sm:text-sm focus:outline-none resize-y leading-relaxed"
                spellCheck={false}
              />
            </div>

            {/* Query Result Section */}
            <div className="border-t border-slate-200 p-4 bg-slate-50 flex-1 min-h-[350px] overflow-auto">
              {queryResult ? (
                queryResult.success ? (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                          สำเร็จ ({queryResult.type})
                        </span>
                        {queryResult.rowCount !== undefined && (
                          <span className="text-xs text-slate-600">
                            พบผลลัพธ์ {queryResult.rowCount} แถว
                          </span>
                        )}
                        {queryResult.changes !== undefined && (
                          <span className="text-xs text-slate-600">
                            แถวที่ได้รับผลกระทบ: {queryResult.changes} แถว
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400">
                        เวลาประมวลผล: {queryResult.executionTimeMs} ms
                      </span>
                    </div>

                    {queryResult.type === 'select' && queryResult.rows && queryResult.rows.length > 0 ? (
                      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto shadow-sm">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-100 text-slate-700 font-mono border-b border-slate-200">
                            <tr>
                              {queryResult.columns.map((c: string) => (
                                <th key={c} className="p-2.5 whitespace-nowrap">
                                  {c}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {queryResult.rows.map((r: any, idx: number) => (
                              <tr key={idx} className="hover:bg-slate-50">
                                {queryResult.columns.map((c: string) => (
                                  <td key={c} className="p-2.5 max-w-xs truncate text-slate-700">
                                    {r[c] === null ? (
                                      <span className="text-slate-300 italic">NULL</span>
                                    ) : (
                                      String(r[c])
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="p-6 bg-white rounded-lg border border-slate-200 text-center text-xs text-slate-600">
                        {queryResult.message || 'คำสั่งสำเร็จเรียบร้อย'}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs">
                    <div className="font-bold flex items-center gap-1.5 mb-1">
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                      <span>SQL Syntax / Execution Error</span>
                    </div>
                    <pre className="font-mono text-[11px] whitespace-pre-wrap">{queryResult.message}</pre>
                  </div>
                )
              ) : (
                <div className="h-48 flex flex-col items-center justify-center text-slate-400 text-xs">
                  <Code className="w-8 h-8 mb-2 text-slate-300" />
                  <span>กดปุ่ม "รันคำสั่ง SQL" เพื่อดูผลลัพธ์</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Schema & Script (Oracle / MUT Project DDL & DML) */}
        {activeTab === 'schema' && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  <span>สคริปต์ SQL พร้อมใช้งาน (Oracle MUT Database & SQLite)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  สคริปต์ CREATE TABLE และ INSERT ข้อมูลจริงทั้งหมด สามารถนำไปรันใน Oracle SQL Developer หรือ Live SQL ได้ทันที
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex bg-slate-200 p-0.5 rounded-lg text-xs font-medium">
                  <button
                    onClick={() => setExportFormat('oracle')}
                    className={`px-3 py-1.5 rounded-md transition ${
                      exportFormat === 'oracle'
                        ? 'bg-blue-600 text-white shadow-sm font-semibold'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Oracle (MUT Project)
                  </button>
                  <button
                    onClick={() => setExportFormat('sqlite')}
                    className={`px-3 py-1.5 rounded-md transition ${
                      exportFormat === 'sqlite'
                        ? 'bg-blue-600 text-white shadow-sm font-semibold'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    SQLite / ANSI SQL
                  </button>
                </div>

                <button
                  onClick={handleCopyScript}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 transition"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedScript ? 'คัดลอกแล้ว' : 'คัดลอก SQL'}</span>
                </button>

                <button
                  onClick={handleDownloadScript}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ดาวน์โหลดไฟล์ .sql</span>
                </button>
              </div>
            </div>

            <div className="p-4 bg-slate-900 overflow-auto max-h-[600px]">
              {loadingScript ? (
                <div className="text-slate-400 text-xs py-10 text-center">กำลังสร้างสคริปต์ SQL...</div>
              ) : (
                <pre className="text-emerald-400 font-mono text-xs leading-relaxed whitespace-pre selection:bg-blue-600 selection:text-white">
                  {exportedScript}
                </pre>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: Operation History & Sync Settings */}
        {activeTab === 'history' && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden p-6 flex flex-col gap-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-600" />
                <span>ประวัติการทำงานและการซิงค์ข้อมูล (Audit Logs)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                บันทึกการทำงานของคำสั่ง SQL, การสร้าง/ลบตาราง และการซิงค์ข้อมูลระหว่างหน้าเว็บกับฐานข้อมูล
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3 w-28">เวลา</th>
                    <th className="p-3 w-40">ประเภทคำสั่ง</th>
                    <th className="p-3">รายละเอียด</th>
                    <th className="p-3 w-24 text-center">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {syncLogs.map((log, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 font-mono text-[11px]">
                      <td className="p-3 text-slate-500">{log.time}</td>
                      <td className="p-3 font-semibold text-blue-700">{log.type}</td>
                      <td className="p-3 text-slate-700 font-sans text-xs">{log.detail}</td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            log.status === 'ok'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {log.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {syncLogs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400 font-sans text-xs">
                        ยังไม่มีประวัติการทำงานในรอบนี้ (ทดลองทำการซิงค์ หรือสร้างตารางใหม่เพื่อดูประวัติ)
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* MODAL: เพิ่มตารางใหม่ (Create New Table) */}
      {/* ========================================================= */}
      {showNewTableModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-fadeIn">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                  <TableIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">เพิ่มตารางใหม่ในฐานข้อมูล SQL</h3>
                  <p className="text-xs text-slate-500">กำหนดชื่อตารางและโครงสร้างคอลัมน์ที่ต้องการ</p>
                </div>
              </div>
              <button
                onClick={() => setShowNewTableModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTable} className="p-6 flex-1 overflow-y-auto flex flex-col gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  ชื่อตาราง (Table Name) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น maintenance_logs, fuel_records, feedback..."
                  value={newTableName}
                  onChange={(e) => setNewTableName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">ใช้ตัวอักษรภาษาอังกฤษตัวพิมพ์เล็ก ตัวเลข และ _ เท่านั้น</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    คอลัมน์ของตาราง ({newTableCols.length})
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setNewTableCols((prev) => [
                        ...prev,
                        { name: '', type: 'TEXT', primaryKey: false, notNull: false, defaultValue: '' },
                      ])
                    }
                    className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่มคอลัมน์</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {newTableCols.map((col, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center gap-2.5"
                    >
                      <input
                        type="text"
                        required
                        placeholder="ชื่อคอลัมน์ (เช่น title)"
                        value={col.name}
                        onChange={(e) => {
                          const val = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
                          setNewTableCols((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, name: val } : c))
                          );
                        }}
                        className="w-full sm:w-1/3 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />

                      <select
                        value={col.type}
                        onChange={(e) =>
                          setNewTableCols((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, type: e.target.value } : c))
                          )
                        }
                        className="w-full sm:w-1/4 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none"
                      >
                        <option value="TEXT">TEXT (ข้อความ)</option>
                        <option value="INTEGER">INTEGER (ตัวเลขจำนวนเต็ม)</option>
                        <option value="REAL">REAL (ทศนิยม / เงิน)</option>
                        <option value="TIMESTAMP">TIMESTAMP (วันเวลา)</option>
                        <option value="BLOB">BLOB (ไบนารี)</option>
                      </select>

                      <div className="flex items-center gap-3 w-full sm:w-auto text-xs">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={col.primaryKey}
                            onChange={(e) =>
                              setNewTableCols((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, primaryKey: e.target.checked } : c
                                )
                              )
                            }
                            className="rounded text-blue-600"
                          />
                          <span className="font-semibold text-purple-700">PK</span>
                        </label>

                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={col.notNull}
                            onChange={(e) =>
                              setNewTableCols((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, notNull: e.target.checked } : c
                                )
                              )
                            }
                            className="rounded text-blue-600"
                          />
                          <span>Not Null</span>
                        </label>
                      </div>

                      {newTableCols.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewTableCols((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-600 ml-auto"
                          title="ลบคอลัมน์นี้"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3 mt-auto">
                <button
                  type="button"
                  onClick={() => setShowNewTableModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition"
                >
                  สร้างตารางทันที
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: เพิ่มคอลัมน์ในตารางเดิม (Add Column) */}
      {/* ========================================================= */}
      {showAddColModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-fadeIn">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
              <h3 className="font-bold text-slate-900 text-sm">
                เพิ่มคอลัมน์ในตาราง "{selectedTable}"
              </h3>
              <button
                onClick={() => setShowAddColModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddColumn} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ชื่อคอลัมน์ *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น status_note, updated_by..."
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">ชนิดข้อมูล (Type)</label>
                <select
                  value={newColType}
                  onChange={(e) => setNewColType(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none"
                >
                  <option value="TEXT">TEXT (ข้อความ)</option>
                  <option value="INTEGER">INTEGER (ตัวเลข)</option>
                  <option value="REAL">REAL (ทศนิยม)</option>
                  <option value="TIMESTAMP">TIMESTAMP (วันเวลา)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">ค่าเริ่มต้น (Default Value)</label>
                <input
                  type="text"
                  placeholder="เช่น 0 หรือ 'active' (เว้นว่างได้)"
                  value={newColDefault}
                  onChange={(e) => setNewColDefault(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddColModal(false)}
                  className="px-3.5 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg"
                >
                  เพิ่มคอลัมน์
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: เพิ่ม/แก้ไขแถวข้อมูล (Insert / Edit Row) */}
      {/* ========================================================= */}
      {showRowModal && tableData && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-fadeIn">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">
                {isEditingRow ? `แก้ไขข้อมูลในตาราง "${selectedTable}"` : `เพิ่มแถวข้อมูลใหม่ใน "${selectedTable}"`}
              </h3>
              <button onClick={() => setShowRowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRow} className="p-6 flex-1 overflow-y-auto space-y-4 text-xs">
              {tableData.columns.map((col) => {
                const isPk = col.pk;
                const val = rowFormData[col.name];
                return (
                  <div key={col.name}>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-mono font-semibold text-slate-700">
                        {col.name}
                        {isPk && <span className="ml-1 text-purple-600 font-bold">(PK)</span>}
                        {col.notNull && <span className="ml-1 text-rose-500">*</span>}
                      </label>
                      <span className="text-[10px] text-slate-400 font-mono">{col.type}</span>
                    </div>

                    <input
                      type="text"
                      disabled={isEditingRow && Boolean(isPk)}
                      value={val !== null && val !== undefined ? String(val) : ''}
                      onChange={(e) =>
                        setRowFormData((prev) => ({
                          ...prev,
                          [col.name]: e.target.value,
                        }))
                      }
                      className={`w-full px-3 py-2 border rounded-lg font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                        isEditingRow && Boolean(isPk) ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'
                      }`}
                    />
                  </div>
                );
              })}

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRowModal(false)}
                  className="px-4 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm"
                >
                  บันทึกข้อมูล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 border border-slate-200 space-y-4 animate-fadeIn">
            <h4 className="font-bold text-slate-900 text-sm">{confirmModal.title}</h4>
            <p className="text-xs text-slate-600 leading-relaxed">{confirmModal.message}</p>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => confirmModal.onConfirm()}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

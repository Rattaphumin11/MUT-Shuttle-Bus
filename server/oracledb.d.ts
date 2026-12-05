declare module 'oracledb' {
  namespace oracledb {
    export interface Pool {
      getConnection(): Promise<Connection>;
      close(drainTime?: number): Promise<void>;
      [key: string]: any;
    }

    export interface Connection {
      execute(sql: string, bindParams?: any, options?: Record<string, any>): Promise<any>;
      close(): Promise<void>;
      commit(): Promise<void>;
      rollback(): Promise<void>;
      [key: string]: any;
    }
  }

  const oracledb: {
    OUT_FORMAT_OBJECT: number;
    OUT_FORMAT_ARRAY: number;
    outFormat: number;
    autoCommit: boolean;
    createPool: (config: Record<string, any>) => Promise<oracledb.Pool>;
    getConnection: (config?: Record<string, any>) => Promise<oracledb.Connection>;
    [key: string]: any;
  };

  export default oracledb;
}

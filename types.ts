export enum UserRole {
  EMPLOYEE = 'EMPLOYEE',
  BOSS = 'BOSS'
}

export enum LeaveStatus {
  PENDING = '待审批',
  APPROVED = '已通过',
  REJECTED = '已拒绝',
  CANCELLED = '已撤销'
}

export type LeaveUnit = 'day' | 'hour';

export interface LeaveRequest {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  startDate: string; // ISO string
  endDate: string; // ISO string
  unit: LeaveUnit;
  durationVal: number; // Numeric value for calculation
  durationDisplay: string; // e.g., "1.5 天" or "3 小时"
  type: '事假' | '病假' | '月假' | '调休';
  reason: string;
  rejectionReason?: string; // Reason provided by boss when rejecting
  status: LeaveStatus;
  createdAt: number;
  deductsQuota: boolean; // Whether this request deducts from monthly balance
}

export interface AppSettings {
  minAdvanceDays: number;
  cancelDeadlineHours: number;
  maxDailyLeaves: number;
  defaultMonthlyLeaveQuota: number;
  companyInviteCode: string;
}

export interface User {
  id: string;
  phone: string; // Login ID
  name: string;
  role: UserRole;
  jobTitle?: string; // New field, optional string
  avatar: string;
  monthlyLeaveBalance: number; // 剩余月假
  isActive: boolean; // Needs boss approval
  canApprove: boolean; // Permission to approve leaves
  jobNumber: string; // Employee ID
}

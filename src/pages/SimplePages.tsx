import { CrudPage } from '../components/crud/CrudPage'
import { TenantLogoAction } from '../components/TenantLogo'
import { expenseHeadsConfig, institutionsConfig, paymentHeadsConfig, receiptHeadsConfig, rolesConfig, tenantsConfig } from '../config/resources'

const tenantsWithLogo = { ...tenantsConfig, rowActions: (row: Parameters<NonNullable<typeof tenantsConfig.rowActions>>[0]) => <TenantLogoAction row={row} /> }

export const ExpenseHeadsPage = () => <CrudPage config={expenseHeadsConfig} />
export const PaymentHeadsPage = () => <CrudPage config={paymentHeadsConfig} />
export const ReceiptHeadsPage = () => <CrudPage config={receiptHeadsConfig} />
export const TenantsPage = () => <CrudPage config={tenantsWithLogo} />
export const InstitutionsPage = () => <CrudPage config={institutionsConfig} />
export const RolesPage = () => <CrudPage config={rolesConfig} />

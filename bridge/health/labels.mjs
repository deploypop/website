// The platform owns these names. The authenticated API is authoritative for availability.
const reservedNames=new Set('www hello picnic api app apps admin console dashboard account accounts mail email smtp auth login signin signup support help status assets static cdn dev test stage staging prod gateway public private internal docs blog billing deploypop security localhost abuse root system manage checkout payments ftp webmail'.split(' '))
export function labelOK(label){
 return typeof label==='string'&&/^[a-z][a-z0-9-]{1,30}[a-z0-9]$/.test(label)&&!label.includes('--')&&!label.startsWith('deploypop-')&&!reservedNames.has(label)
}
export function publicHost(id,label){
 if(label&&!labelOK(label))throw Error('invalid_input')
 return 'https://'+(label||id)+'.apps.deploypop.com'
}

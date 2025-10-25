import ClipForm from '@/components/ClipForm'
import MenuNav from '@/components/Menunav'
import TabInfo from '@/components/TabInfo'

export default function AddPage() {
  return (
    <div>
      <MenuNav />
      <div className="pt-4">
        <TabInfo />
        <hr />
        <ClipForm />
      </div>
    </div>
  )
}

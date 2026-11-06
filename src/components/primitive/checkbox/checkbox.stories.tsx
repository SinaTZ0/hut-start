import type { Meta, StoryObj } from "@storybook/react-vite";

import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "../field/field";
import { Label } from "../label/label";
import { Checkbox } from "./checkbox";

/*===== Meta =====*/
const meta = {
  title: "Primitive/Checkbox",
  component: Checkbox,
  args: { defaultChecked: true, id: "checkbox-playground" },
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

const SERVICES = [
  { value: "library", label: "کتابخانه" },
  { value: "dorm", label: "خوابگاه" },
  { value: "food", label: "سلف سرویس" },
];

/*===== Stories =====*/
export const Playground: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      <Checkbox {...args} />
      <Label htmlFor={args.id}>شرایط را خواندم و می‌پذیرم.</Label>
    </div>
  ),
};

/** Many answers to one question: a FieldLabel wrapping a Field turns each into a card, as the radio group's do. */
export const ChoiceCards: Story = {
  render: () => (
    <FieldSet>
      <FieldLegend variant="label">از کدام خدمات استفاده می‌کنید؟</FieldLegend>
      <div className="grid gap-3">
        {SERVICES.map((service, index) => (
          <FieldLabel key={service.value} htmlFor={`service-${service.value}`}>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>{service.label}</FieldTitle>
              </FieldContent>
              <Checkbox id={`service-${service.value}`} defaultChecked={index === 0} />
            </Field>
          </FieldLabel>
        ))}
      </div>
    </FieldSet>
  ),
};

export const Invalid: Story = {
  args: { defaultChecked: false, "aria-invalid": true },
  render: (args) => (
    <Field orientation="horizontal">
      <Checkbox {...args} />
      <FieldContent>
        <Label htmlFor={args.id}>شرایط را خواندم و می‌پذیرم.</Label>
        <FieldDescription>برای فرستادن فرم باید این را بپذیرید.</FieldDescription>
      </FieldContent>
    </Field>
  ),
};

export const Disabled: Story = {
  args: { disabled: true },
  render: Playground.render,
};
